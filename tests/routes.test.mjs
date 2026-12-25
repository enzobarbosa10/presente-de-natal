// Rotas da API. As que exigem login são descobertas no disco: uma rota nova
// sem `requireUserId()` falha aqui, a menos que entre na lista de públicas.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { globSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { signIn } from "./support/clerk.mjs";
import { DRAFT_ID, draftRow, imageId, OWNER, PRESENT_ID, validDraft } from "./support/fixtures.mjs";
import { answer, queries } from "./support/neon.mjs";
import { jsonRequest, resetServer } from "./support/server.mjs";

const API = fileURLToPath(new URL("../src/app/api/", import.meta.url));
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
/** As URLs das fotos são públicas para quem recebeu o presente. */
const PUBLIC = ["GET /api/images"];

const token = (pathname) => ({
  type: "blob.generate-client-token",
  payload: { pathname, clientPayload: null, multipart: false },
});
const BODIES = { "/api/images/upload": token(`images/${imageId(1)}-full.webp`) };

const files = globSync("**/route.ts", { cwd: API }).map((file) => file.replaceAll("\\", "/")).sort();
const handlers = [];
for (const file of files) {
  const path = `/api/${file.replace(/\/route\.ts$/, "")}`;
  const exported = await import(`@/app/api/${file}`);
  for (const method of METHODS) if (exported[method]) handlers.push({ method, path, handler: exported[method] });
}

function call({ method, path, handler }, { id = DRAFT_ID, query = "", body = BODIES[path] ?? {} } = {}) {
  const request = jsonRequest(path.replace("[id]", id) + query, method, method === "GET" ? undefined : body);
  return handler(request, { params: Promise.resolve({ id }) });
}
const find = (name) => handlers.find(({ method, path }) => `${method} ${path}` === name);

beforeEach(resetServer);

test("as rotas esperadas existem", () => {
  assert.deepEqual(
    [
      "GET /api/drafts",
      "PUT /api/drafts/[id]",
      "DELETE /api/drafts/[id]",
      "POST /api/experiences",
      "DELETE /api/experiences/[id]",
      "GET /api/images",
      "POST /api/images",
      "POST /api/images/delete",
      "POST /api/images/upload",
      "DELETE /api/presents/[id]",
      "POST /api/presents/publish",
    ].filter((name) => !find(name)),
    [],
  );
});

for (const item of handlers) {
  const name = `${item.method} ${item.path}`;
  if (PUBLIC.includes(name)) continue;
  test(`${name} exige login`, async () => {
    const response = await call(item);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "unauthorized");
    assert.equal(queries.length, 0);
  });
}

test("corpo que não é objeto é 422, nunca 500", async () => {
  signIn(OWNER);
  for (const item of handlers.filter(({ method }) => method === "POST" || method === "PUT")) {
    for (const body of ["null", "[]", "1", "{"]) {
      assert.equal((await call(item, { body })).status, 422, `${item.method} ${item.path} ${body}`);
    }
  }
  assert.equal(queries.length, 0);
});

test("GET /api/drafts encaminha presente e rascunho da URL", async () => {
  signIn(OWNER);
  answer("select", "drafts", [draftRow()]);
  const response = await call(find("GET /api/drafts"), { query: `?rascunho=${DRAFT_ID}` });
  assert.deepEqual(await response.json(), { draft: validDraft() });
  assert.ok(queries[0].params.includes(DRAFT_ID));
  await call(find("GET /api/drafts"), { query: `?presente=${PRESENT_ID}` });
  assert.ok(queries[1].params.includes(PRESENT_ID));
});

test("publicar com revisão antiga responde 409", async () => {
  signIn(OWNER);
  answer("select", "drafts", [draftRow()]);
  const response = await call(find("POST /api/presents/publish"), { body: { draftId: DRAFT_ID, expectedRevision: 2 } });
  assert.equal(response.status, 409);
});

test("remover responde ok, ou 404 se não for da pessoa", async () => {
  signIn(OWNER);
  for (const [name, table] of [
    ["DELETE /api/presents/[id]", "presents"],
    ["DELETE /api/experiences/[id]", "experiences"],
  ]) {
    assert.equal((await call(find(name), { id: PRESENT_ID })).status, 404);
    answer("update", table, [{ id: PRESENT_ID }]);
    assert.deepEqual(await (await call(find(name), { id: PRESENT_ID })).json(), { ok: true });
  }
});

test("token de upload só para o caminho combinado e dentro do teto", async () => {
  signIn(OWNER);
  const upload = find("POST /api/images/upload");
  answer("select", "images", [{ total: 0 }]);
  const response = await call(upload);
  assert.equal(response.status, 200);
  const { options } = await response.json();
  assert.equal(options.addRandomSuffix, true);
  assert.deepEqual(options.allowedContentTypes, ["image/webp", "image/jpeg"]);

  for (const pathname of ["images/x.webp", `images/../${imageId(1)}-full.webp`, `docs/${imageId(1)}-full.webp`, null]) {
    assert.equal((await call(upload, { body: token(pathname) })).status, 422);
  }
  answer("select", "images", [{ total: 300 }]);
  assert.equal((await call(upload)).status, 422);
});

test("excluir fotos exige uma lista de textos", async () => {
  signIn(OWNER);
  const remove = find("POST /api/images/delete");
  for (const ids of [undefined, "abc", [1], Array(51).fill(imageId(1))]) {
    assert.equal((await call(remove, { body: { ids } })).status, 422);
  }
  assert.deepEqual(await (await call(remove, { body: { ids: [] } })).json(), { deleted: 0 });
});
