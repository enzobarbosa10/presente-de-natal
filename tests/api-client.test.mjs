// Chamadas do navegador à API: tradução de erros, repetição e publicação.
import { test } from "node:test";
import assert from "node:assert/strict";
import { publishDraft, PublishValidationError } from "@/features/memories/services/publish";
import { apiFetch } from "@/lib/api/client";
import { StorageError } from "@/lib/storage/errors";
import { DRAFT_ID, validDraft } from "./support/fixtures.mjs";

/** Substitui o fetch: cada chamada consome a próxima resposta (ou erro). */
function mockFetch(t, ...replies) {
  return t.mock.method(globalThis, "fetch", async () => {
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return reply;
  });
}
const failure = (status, error) => Response.json({ error }, { status });
const codeOf = (code) => (error) => error instanceof StorageError && error.code === code;

test("status viram códigos conhecidos", async (t) => {
  for (const [status, code] of [[401, "unauthorized"], [404, "not-found"], [409, "conflict"], [413, "invalid"], [422, "invalid"], [500, "unknown"]]) {
    mockFetch(t, failure(status, { code: "x" }));
    await assert.rejects(apiFetch("/api/x", { method: "PUT" }), codeOf(code));
  }
});

test("mensagem do servidor só aparece quando explica o que corrigir", async (t) => {
  mockFetch(t, failure(422, { message: "Falta a carta.", step: 3 }), failure(500, { message: "stack interno" }));
  await assert.rejects(apiFetch("/api/x"), (error) => error.message === "Falta a carta." && error.details.step === 3);
  await assert.rejects(apiFetch("/api/x"), (error) => !error.message.includes("stack"));
});

test("queda de rede e resposta HTML viram StorageError", async (t) => {
  mockFetch(t, new TypeError("fetch failed"), new Response("<html>", { status: 502 }), new Response("<html>"));
  await assert.rejects(apiFetch("/api/x"), codeOf("network"));
  await assert.rejects(apiFetch("/api/x"), codeOf("unknown"));
  await assert.rejects(apiFetch("/api/x"), codeOf("unknown"));
});

test("só chamadas idempotentes são repetidas, e só em falha passageira", async (t) => {
  let fetch = mockFetch(t, new TypeError("fetch failed"), Response.json({ ok: true }));
  assert.deepEqual(await apiFetch("/api/x", { method: "POST", idempotent: true }), { ok: true });
  assert.equal(fetch.mock.callCount(), 2);

  fetch = mockFetch(t, failure(422, {}));
  await assert.rejects(apiFetch("/api/x", { method: "POST", idempotent: true }));
  assert.equal(fetch.mock.callCount(), 1);

  fetch = mockFetch(t, new TypeError("fetch failed"));
  await assert.rejects(apiFetch("/api/x", { method: "PUT" }));
  assert.equal(fetch.mock.callCount(), 1);
});

test("keepalive é dispensado quando o corpo passa do que o navegador aceita", async (t) => {
  const fetch = mockFetch(t, Response.json({}), Response.json({}));
  await apiFetch("/api/x", { method: "PUT", body: "a", keepalive: true });
  await apiFetch("/api/x", { method: "PUT", body: "é".repeat(40_000), keepalive: true });
  assert.deepEqual(fetch.mock.calls.map((call) => Boolean(call.arguments[1].keepalive)), [true, false]);
});

test("publicar valida antes da rede e leva à etapa com pendência", async () => {
  const memories = { publishDraft: () => assert.fail("não deveria chamar o servidor") };
  await assert.rejects(
    publishDraft(validDraft({ gifts: [] }), memories, new Date(), 3),
    (error) => error instanceof PublishValidationError && error.step === 2,
  );
});

test("publicar envia a revisão vista e traduz a etapa recusada pelo servidor", async () => {
  const calls = [];
  const memories = { publishDraft: async (...args) => (calls.push(args), { updated: false }) };
  await publishDraft(validDraft(), memories, new Date(), 3);
  assert.deepEqual(calls, [[DRAFT_ID, 3]]);

  const reject = (error) => ({ publishDraft: () => Promise.reject(error) });
  await assert.rejects(
    publishDraft(validDraft(), reject(new StorageError("invalid", { details: { step: 1 } })), new Date(), 3),
    (error) => error instanceof PublishValidationError && error.step === 1,
  );
  await assert.rejects(publishDraft(validDraft(), reject(new StorageError("conflict")), new Date(), 3), codeOf("conflict"));
});
