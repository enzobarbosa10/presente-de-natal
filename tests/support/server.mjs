// Utilidades dos testes do servidor.
import assert from "node:assert/strict";
import { invalidatedTags, resetCache } from "./next-cache.mjs";
import { resetBlob } from "./blob.mjs";
import { signOut } from "./clerk.mjs";
import { resetDb, writes } from "./neon.mjs";
import { runAfterTasks } from "./next-server.mjs";

/** Volta os dublês ao estado inicial; use em beforeEach. */
export async function resetServer() {
  await runAfterTasks();
  resetDb();
  resetBlob();
  resetCache();
  signOut();
}

/** Espera um ApiError com este código e devolve o erro. */
export async function rejectsWith(code, promise) {
  let failure = null;
  await assert.rejects(promise, (error) => {
    failure = error;
    return true;
  });
  assert.equal(failure.code, code, String(failure.stack));
  return failure;
}

/** Nada foi gravado nem invalidado. */
export function assertUntouched() {
  assert.deepEqual(writes(), []);
  assert.deepEqual(invalidatedTags, []);
}

/** A consulta é restrita à pessoa: o id dela vai como parâmetro e filtra owner_id. */
export function assertScopedTo(ownerId, query) {
  assert.ok(query, "consulta não executada");
  assert.ok(query.params.includes(ownerId), query.text);
  assert.match(query.text, /owner_id/);
}

export function jsonRequest(path, method = "GET", body = undefined) {
  return new Request(`http://localhost${path}`, {
    method,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}
