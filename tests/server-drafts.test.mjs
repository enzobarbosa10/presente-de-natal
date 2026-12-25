// Rascunhos no servidor: leitura, controle de revisão e exclusão.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { LIMITS } from "@/features/memories/constants";
import { deleteDraft, listOwnerDrafts, loadDraft, saveDraft } from "@/server/drafts";
import { OWNER_LIMITS } from "@/server/limits";
import { DRAFT_ID, draftRow, gift, imageId, OWNER, photo, PRESENT_ID, validContent, validDraft } from "./support/fixtures.mjs";
import { answer, executed, queries } from "./support/neon.mjs";
import { runAfterTasks } from "./support/next-server.mjs";
import { assertScopedTo, assertUntouched, rejectsWith, resetServer } from "./support/server.mjs";

const NOW = new Date("2026-12-24T12:00:00Z");
const isCount = (query) => query.text.includes("count(");
const save = (body, id = DRAFT_ID) => saveDraft(OWNER, id, body);

beforeEach(async () => {
  await resetServer();
  answer("select", "drafts", (query) => (isCount(query) ? [{ total: 0 }] : undefined));
});

test("sem opções, retoma o rascunho da pessoa ou começa em branco", async () => {
  assert.equal(await loadDraft(OWNER), null);
  answer("select", "drafts", [draftRow()]);
  assert.deepEqual(await loadDraft(OWNER, {}), validDraft());
  for (const query of queries) {
    assertScopedTo(OWNER, query);
    assert.match(query.text, /published_present_id is null/);
  }
});

test("rascunho específico: só o da própria pessoa", async () => {
  answer("select", "drafts", [draftRow()]);
  assert.equal((await loadDraft(OWNER, { draftId: DRAFT_ID })).id, DRAFT_ID);
  assertScopedTo(OWNER, queries[0]);
  assert.ok(queries[0].params.includes(DRAFT_ID));

  answer("select", "drafts", []);
  await rejectsWith("not-found", loadDraft(OWNER, { draftId: DRAFT_ID }));
});

test("ids malformados são not-found sem consultar o banco", async () => {
  await rejectsWith("not-found", loadDraft(OWNER, { draftId: "../x" }));
  await rejectsWith("not-found", loadDraft(OWNER, { presentId: "a'b" }));
  await rejectsWith("not-found", deleteDraft(OWNER, "x"));
  assert.equal(queries.length, 0);
});

test("editar presente publicado abre o rascunho que já existe", async () => {
  answer("select", "drafts", [draftRow({ published_present_id: PRESENT_ID })]);
  assert.equal((await loadDraft(OWNER, { presentId: PRESENT_ID })).publishedPresentId, PRESENT_ID);
  assertUntouched();
});

test("editar presente alheio ou removido é not-found e não cria rascunho", async () => {
  await rejectsWith("not-found", loadDraft(OWNER, { presentId: PRESENT_ID }));
  assertUntouched();
});

test("lista de rascunhos resume os não publicados da pessoa", async () => {
  answer("select", "drafts", [{ id: DRAFT_ID, recipient_name: null, photo_count: "2", updated_at: NOW }]);
  assert.deepEqual(await listOwnerDrafts(OWNER), [
    { id: DRAFT_ID, recipientName: "", photoCount: 2, updatedAt: NOW.toISOString() },
  ]);
  assertScopedTo(OWNER, queries[0]);
});

test("gravação na revisão certa devolve a revisão seguinte", async () => {
  answer("update", "drafts", [{ revision: 4, updated_at: NOW, previous_content: validContent() }]);
  assert.deepEqual(await save({ draft: validDraft(), expectedRevision: 3 }), { revision: 4, updatedAt: NOW.toISOString() });
  const [query] = executed("update", "drafts");
  assertScopedTo(OWNER, query);
  assert.ok(query.params.includes(3));
  assert.equal(executed("insert", "drafts").length, 0);
});

test("grava só o conteúdo, sem campos de controle nem desconhecidos", async () => {
  answer("update", "drafts", [{ revision: 4, updated_at: NOW, previous_content: validContent() }]);
  await save({ draft: { ...validDraft(), owner_id: "user_outra", publishedPresentId: "presente9999" }, expectedRevision: 3 });
  const content = executed("update", "drafts")[0].params.find((value) => String(value).startsWith("{"));
  assert.deepEqual(JSON.parse(content), validContent());
});

test("revisão antiga é conflito e não sobrescreve", async () => {
  answer("select", "drafts", (query) => (isCount(query) ? undefined : [{ revision: 7, updated_at: NOW, same: false }]));
  await rejectsWith("conflict", save({ draft: validDraft(), expectedRevision: 3 }));
  assert.equal(executed("insert", "drafts").length, 0);
});

test("rascunho apagado em outra aba não renasce", async () => {
  await rejectsWith("conflict", save({ draft: validDraft(), expectedRevision: 3 }));
  assert.equal(executed("insert", "drafts").length, 0);
});

test("reenvio do que já foi gravado devolve a revisão do banco", async () => {
  answer("select", "drafts", (query) => (isCount(query) ? undefined : [{ revision: 4, updated_at: NOW, same: true }]));
  assert.equal((await save({ draft: validDraft(), expectedRevision: 3 })).revision, 4);
  // Revisão à frente da do banco não é reenvio.
  await rejectsWith("conflict", save({ draft: validDraft(), expectedRevision: 9 }));
});

test("primeira gravação cria o rascunho em nome da pessoa", async () => {
  answer("insert", "drafts", [{ revision: 1, updated_at: NOW }]);
  assert.equal((await save({ draft: validDraft(), expectedRevision: 0 })).revision, 1);
  assertScopedTo(OWNER, executed("insert", "drafts")[0]);
});

test("id já usado por outra pessoa é conflito", async () => {
  await rejectsWith("conflict", save({ draft: validDraft(), expectedRevision: 0 }));
});

test("teto de rascunhos vale só na criação", async () => {
  answer("select", "drafts", (query) => (isCount(query) ? [{ total: OWNER_LIMITS.drafts }] : undefined));
  const error = await rejectsWith("invalid", save({ draft: validDraft(), expectedRevision: 0 }));
  assert.match(error.message, new RegExp(String(OWNER_LIMITS.drafts)));
  assertUntouched();

  answer("update", "drafts", [{ revision: 4, updated_at: NOW, previous_content: validContent() }]);
  assert.equal((await save({ draft: validDraft(), expectedRevision: 3 })).revision, 4);
});

test("corpo inválido é recusado sem gravar", async () => {
  const draft = validDraft();
  for (const body of [
    null,
    {},
    { draft },
    { draft, expectedRevision: -1 },
    { draft, expectedRevision: "3" },
    { draft: { ...draft, photos: Array.from({ length: LIMITS.photosMax + 1 }, (_, i) => photo(i)) }, expectedRevision: 3 },
    { draft: { ...draft, gifts: Array.from({ length: LIMITS.giftsMax + 1 }, (_, i) => gift(i)) }, expectedRevision: 3 },
  ]) {
    await rejectsWith("invalid", save(body));
  }
  await rejectsWith("invalid", save({ draft, expectedRevision: 3 }, "../x"));
  assertUntouched();
});

test("corpo sem rascunho não apaga o conteúdo gravado", async () => {
  answer("update", "drafts", [{ revision: 4, updated_at: NOW, previous_content: validContent() }]);
  for (const draft of [undefined, null, "texto", [], 5]) {
    await rejectsWith("invalid", save({ draft, expectedRevision: 3 }));
  }
  assertUntouched();
});

test("depois de gravar, limpa só as fotos que saíram do rascunho", async () => {
  answer("update", "drafts", [{ revision: 4, updated_at: NOW, previous_content: validContent() }]);
  await save({ draft: validDraft({ photos: [photo(1)] }), expectedRevision: 3 });
  assert.equal(executed("delete", "images").length, 0);
  await runAfterTasks();
  const [query] = executed("delete", "images");
  assertScopedTo(OWNER, query);
  assert.deepEqual(query.params.find(Array.isArray), [imageId(0)]);
});

test("falha na limpeza de fotos não atrapalha a gravação", async (t) => {
  t.mock.method(console, "error", () => {});
  answer("update", "drafts", [{ revision: 4, updated_at: NOW, previous_content: validContent() }]);
  answer("delete", "images", new Error("banco fora"));
  await save({ draft: validDraft({ photos: [] }), expectedRevision: 3 });
  await runAfterTasks();
});

test("excluir rascunho limpa as fotos dele; alheio não apaga nada", async () => {
  await deleteDraft(OWNER, DRAFT_ID);
  await runAfterTasks();
  assertScopedTo(OWNER, executed("delete", "drafts")[0]);
  assert.equal(executed("delete", "images").length, 0);

  answer("delete", "drafts", [{ content: validContent() }]);
  await deleteDraft(OWNER, DRAFT_ID);
  await runAfterTasks();
  assert.deepEqual(executed("delete", "images")[0].params.find(Array.isArray), [imageId(0), imageId(1)]);
});
