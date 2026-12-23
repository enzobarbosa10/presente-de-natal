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

try {
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const { rows } = await client.query("select name from schema_migrations");
  const applied = new Set(rows.map((row) => row.name));
  const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(join(dir, file), "utf8");
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`aplicada: ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
  console.log("banco atualizado.");
} finally {
  client.release();
  await pool.end();
}
