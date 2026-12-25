// Leitura do corpo e conversão de erros das rotas da API.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, readJson, readJsonObject, requireUserId, route } from "@/server/http";
import { signIn } from "./support/clerk.mjs";
import { jsonRequest, rejectsWith, resetServer } from "./support/server.mjs";

beforeEach(resetServer);

const post = (body) => jsonRequest("/api/x", "POST", body);

test("readJson lê o corpo e recusa JSON inválido", async () => {
  assert.deepEqual(await readJson(post({ nome: "Érica 💐" })), { nome: "Érica 💐" });
  await rejectsWith("invalid", readJson(post("{")));
  await rejectsWith("invalid", readJson(post("")));
});

test("corpo acima do limite é recusado, contado em bytes", async () => {
  await rejectsWith("too-large", readJson(post("a".repeat(300 * 1024))));
  // 200 mil caracteres, mas 400 mil bytes.
  await rejectsWith("too-large", readJson(post(JSON.stringify("é".repeat(200_000)))));
});

test("corpo em pedaços não escapa do limite por falta de content-length", async () => {
  const chunk = new TextEncoder().encode(" ".repeat(64 * 1024));
  let sent = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (sent++ < 100) controller.enqueue(chunk);
      else controller.close();
    },
  });
  await rejectsWith("too-large", readJson(new Request("http://localhost/", { method: "POST", body, duplex: "half" })));
  assert.ok(sent < 20, `leu ${sent} pedaços`);
});

test("readJsonObject só aceita objetos", async () => {
  assert.deepEqual(await readJsonObject(post({ a: 1 })), { a: 1 });
  for (const body of ["null", "[]", "1", '"texto"', "true"]) await rejectsWith("invalid", readJsonObject(post(body)));
});

test("requireUserId devolve a pessoa logada ou recusa", async () => {
  await rejectsWith("unauthorized", requireUserId());
  signIn("user_ana");
  assert.equal(await requireUserId(), "user_ana");
});

test("route responde JSON e repassa Response pronta", async () => {
  const response = await route(async (value) => ({ value }))(7);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { value: 7 });
  assert.equal(await (await route(async () => undefined)()).json(), null);
  const ready = new Response("pronta", { status: 202 });
  assert.equal(await route(async () => ready)(), ready);
});

test("route converte cada ApiError no status certo", async () => {
  const statuses = {
    unauthorized: 401,
    forbidden: 403,
    "not-found": 404,
    conflict: 409,
    "too-large": 413,
    invalid: 422,
    unknown: 500,
  };
  for (const [code, status] of Object.entries(statuses)) {
    const response = await route(async () => {
      throw new ApiError(code);
    })();
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { error: { code } });
  }
});

test("mensagem e detalhes chegam ao cliente, sem trocar o código", async () => {
  const response = await route(async () => {
    throw new ApiError("invalid", "Falta a carta.", { step: 3, code: "outro" });
  })();
  assert.deepEqual(await response.json(), { error: { step: 3, code: "invalid", message: "Falta a carta." } });
});

test("erro inesperado vira 500 sem vazar a mensagem interna", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const response = await route(async () => {
    throw new Error("senha do banco: 123");
  })();
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /senha/);
  assert.equal(log.mock.callCount(), 1);
});

test("sinais internos do Next seguem adiante", async () => {
  const signal = Object.assign(new Error("redirect"), { digest: "NEXT_REDIRECT;replace;/entrar;307;" });
  await assert.rejects(
    route(async () => {
      throw signal;
    })(),
    signal,
  );
});
