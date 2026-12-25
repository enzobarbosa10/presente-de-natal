// Preparação dos testes (carregada com --import, antes de cada arquivo).
// Ensina o Node a resolver os imports do projeto e troca os serviços externos
// por dublês em tests/support: nenhum teste usa rede, banco ou .env.
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = new URL("../src/", import.meta.url);
const SUPPORT = new URL("./support/", import.meta.url);

const DOUBLES = {
  "server-only": "empty.mjs",
  "@neondatabase/serverless": "neon.mjs",
  "@clerk/nextjs/server": "clerk.mjs",
  "@vercel/blob": "blob.mjs",
  "@vercel/blob/client": "blob.mjs",
  "next/cache": "next-cache.mjs",
  "next/navigation": "next-navigation.mjs",
  "next/server": "next-server.mjs",
};

const SUFFIXES = ["", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx"];

/** Procura o arquivo como o bundler faria: com ou sem extensão, ou o index da pasta. */
function findFile(url) {
  const base = fileURLToPath(url);
  const match = SUFFIXES.map((suffix) => base + suffix).find((path) => existsSync(path) && statSync(path).isFile());
  return match ? pathToFileURL(match).href : null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    const double = Object.hasOwn(DOUBLES, specifier) ? DOUBLES[specifier] : null;
    if (double) return { url: new URL(double, SUPPORT).href, shortCircuit: true };

    const fromSrc = context.parentURL?.startsWith(SRC.href);
    let target = null;
    if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), SRC);
    else if (fromSrc && /^\.{1,2}\//.test(specifier)) target = new URL(specifier, context.parentURL);
    const url = target && findFile(target);
    if (!url) return nextResolve(specifier, context);
    // O package.json não declara "type"; informar o formato evita a releitura (e o aviso) do Node.
    return { url, format: url.endsWith(".ts") ? "module-typescript" : undefined, shortCircuit: true };
  },
});

// Valores fictícios: só o formato importa (o id do store sai do token).
process.env.DATABASE_URL = "postgres://teste.invalid/teste";
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_LojaTeste_segredo";

globalThis.fetch = async (input) => {
  throw new Error(`Rede bloqueada nos testes: ${input instanceof Request ? input.url : input}`);
};
