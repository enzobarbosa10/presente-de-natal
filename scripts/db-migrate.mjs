// Aplica as migrações SQL de db/migrations em ordem, uma única vez cada.
// Uso: npm run db:migrate   (lê DATABASE_URL_UNPOOLED ou DATABASE_URL do .env.local)
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Pool } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL não definida. Rode `vercel env pull` antes.");
  process.exit(1);
}

const dir = join(import.meta.dirname, "..", "db", "migrations");
const pool = new Pool({ connectionString: url });
const client = await pool.connect();

/**
 * Executa `run` em uma transação com trava exclusiva, para que duas execuções
 * simultâneas não apliquem a mesma migração. A trava é da transação (e não da
 * sessão) para valer também em conexão com pooler; o banco a solta sozinho.
 */
async function locked(run) {
  await client.query("begin");
  try {
    await client.query("select pg_advisory_xact_lock(hashtext('presente-de-natal:migrations'))");
    const result = await run();
    await client.query("commit");
    return result;
  } catch (error) {
    // Se a conexão caiu, o rollback também falha: o erro que importa é o original.
    await client.query("rollback").catch(() => {});
    throw error;
  }
}

try {
  await locked(() =>
    client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    ),
  );
  const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    const sql = await readFile(join(dir, file), "utf8");
    const applied = await locked(async () => {
      // Conferido já com a trava: outra execução pode ter acabado de aplicar.
      const { rowCount } = await client.query("select 1 from schema_migrations where name = $1", [file]);
      if (rowCount) return false;
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      return true;
    });
    if (applied) console.log(`aplicada: ${file}`);
  }
  console.log("banco atualizado.");
} finally {
  client.release();
  await pool.end();
}
