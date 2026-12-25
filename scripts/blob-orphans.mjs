// Encontra fotos no Vercel Blob que não têm registro na tabela `images` (envios
// interrompidos no meio). Só lista; para apagar de verdade, passe --delete.
// Uso: npm run blob:orphans [-- --delete]
//      (lê DATABASE_URL e BLOB_READ_WRITE_TOKEN do .env.local)
import { neon } from "@neondatabase/serverless";
import { del, list } from "@vercel/blob";

const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const DELETE_BATCH = 100;

function abort(message) {
  console.error(`Abortado: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const unknown = args.filter((arg) => arg !== "--delete");
if (unknown.length > 0) abort(`opção desconhecida: ${unknown.join(" ")}. Use apenas --delete.`);
const shouldDelete = args.includes("--delete");

const databaseUrl = process.env.DATABASE_URL;
const token = process.env.BLOB_READ_WRITE_TOKEN;
if (!databaseUrl || !token) abort("DATABASE_URL e BLOB_READ_WRITE_TOKEN precisam estar definidas.");
const sql = neon(databaseUrl);

/** URLs em uso. Se a consulta falhar, o erro encerra o script antes de apagar. */
async function registeredUrls() {
  const rows = await sql`select full_url, thumb_url from images`;
  if (rows.length === 0) abort("a tabela images está vazia. O banco configurado é o certo?");
  return new Set(rows.flatMap((row) => [new URL(row.full_url).href, new URL(row.thumb_url).href]));
}

// Os arquivos são listados antes da consulta: o que for registrado no meio do
// caminho aparece no banco e não é tratado como órfão.
const cutoff = Date.now() - MIN_AGE_MS;
const candidates = [];
let cursor;
do {
  const page = await list({ prefix: "images/", cursor, token });
  candidates.push(...page.blobs.filter((blob) => blob.uploadedAt.getTime() < cutoff));
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);

const inUse = await registeredUrls();
const orphans = candidates.filter((blob) => !inUse.has(new URL(blob.url).href));

console.log(`Banco: ${new URL(databaseUrl).host}`);
if (candidates.length > 0) console.log(`Blob:  ${new URL(candidates[0].url).host}`);
for (const blob of orphans) {
  console.log(`${blob.uploadedAt.toISOString()}  ${Math.ceil(blob.size / 1024)} KB  ${blob.pathname}`);
}
const totalMb = orphans.reduce((sum, blob) => sum + blob.size, 0) / 1024 / 1024;
console.log(`${orphans.length} de ${candidates.length} arquivos com mais de 24 h sem registro (${totalMb.toFixed(1)} MB).`);

if (orphans.length * 2 > candidates.length) {
  abort("a maioria dos arquivos parece órfã. Provavelmente o banco e o Blob são de ambientes diferentes.");
}

if (orphans.length > 0 && !shouldDelete) {
  console.log("Simulação: nada foi apagado. Confira o banco e o Blob acima antes de usar --delete.");
}

if (shouldDelete) {
  let deleted = 0;
  for (let start = 0; start < orphans.length; start += DELETE_BATCH) {
    // Consulta de novo logo antes de apagar, porque a exclusão não tem volta.
    const current = await registeredUrls();
    const urls = orphans
      .slice(start, start + DELETE_BATCH)
      .map((blob) => blob.url)
      .filter((url) => !current.has(new URL(url).href));
    if (urls.length > 0) await del(urls, { token });
    deleted += urls.length;
  }
  console.log(`${deleted} arquivos apagados.`);
}
