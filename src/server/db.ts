import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

/**
 * Cliente SQL (HTTP) do Neon. Criado sob demanda para que o build não exija
 * DATABASE_URL. Cada chamada é uma requisição; `sql.transaction([...])`
 * executa várias consultas atomicamente.
 */
export function db(): NeonQueryFunction<false, false> {
  if (client) return client;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não está definida. Rode `vercel env pull`.");
  client = neon(url);
  return client;
}

/** Converte valores de data vindos do driver (Date ou string) para ISO. */
export function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? new Date(value).toISOString() : "";
}
