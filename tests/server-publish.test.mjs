// Publicação. A atomicidade em si depende do Postgres; aqui conferimos o que é
// recusado antes de gravar, o que é gravado e como cada resultado é traduzido.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { publishDraft } from "@/server/publish";
import { OWNER_LIMITS } from "@/server/limits";
import { DRAFT_ID, draftRow, gift, OWNER, photo, PRESENT_ID, validContent } from "./support/fixtures.mjs";
import { answer, executed, queries, writes } from "./support/neon.mjs";
import { invalidatedTags } from "./support/next-cache.mjs";
import { assertScopedTo, assertUntouched, rejectsWith, resetServer } from "./support/server.mjs";

const NOW = new Date("2026-12-24T12:00:00Z");

/** Banco com um rascunho gravado; `saved` é o presente ao fim da transação. */
function database({ row = {}, ownedImages = 2, locked = true, inserted = null, saved = null } = {}) {
  answer("select", "images", [{ total: ownedImages }]);
  answer("select", "drafts", (query) => (query.transaction && !locked ? [] : [draftRow(row)]));
  // Só a leitura final da transação consulta drafts junto com presents.
  answer("select", "presents", (query) => (query.transaction ? [saved ?? { id: null, status: null }] : undefined));
  if (inserted) answer("insert", "presents", [{ id: inserted }]);
}
const savedPresent = (change = {}) => ({ id: PRESENT_ID, status: "published", created_at: NOW, updated_at: NOW, ...change });

beforeEach(resetServer);

test("primeira publicação cria o presente e invalida o cache", async () => {
  database({ inserted: PRESENT_ID, saved: savedPresent() });
  const { present, updated } = await publishDraft(OWNER, DRAFT_ID, 3);
  assert.equal(updated, false);
  assert.deepEqual(present, {
    ...validContent(),
    id: PRESENT_ID,
    schemaVersion: 1,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
  });
  assert.ok(invalidatedTags.some((tag) => tag.includes(PRESENT_ID)));
  assert.ok(invalidatedTags.some((tag) => tag.includes(OWNER)));
});

test("republicar mantém o link", async () => {
  database({ row: { published_present_id: PRESENT_ID }, saved: savedPresent() });
  const { present, updated } = await publishDraft(OWNER, DRAFT_ID, 3);
  assert.equal(updated, true);
  assert.equal(present.id, PRESENT_ID);
});

test("toda gravação acontece dentro da transação", async () => {
  database({ inserted: PRESENT_ID, saved: savedPresent() });
  await publishDraft(OWNER, DRAFT_ID, 3);
  assert.ok(writes().length > 0);
  assert.equal(writes().every((query) => query.transaction), true);
  assert.ok(executed("insert", "present_photos").length > 0);
  assert.ok(executed("insert", "present_gifts").length > 0);
  assertScopedTo(OWNER, queries[0]);
});

test("a versão gravada é a do banco, aparada", async () => {
  database({ row: { content: validContent({ creatorName: "  Ana Souza  " }) }, inserted: PRESENT_ID, saved: savedPresent() });
  assert.equal((await publishDraft(OWNER, DRAFT_ID)).present.creatorName, "Ana Souza");
});

test("revisão diferente da que a pessoa está vendo é conflito", async () => {
  database();
  for (const revision of [2, 4, 0]) await rejectsWith("conflict", publishDraft(OWNER, DRAFT_ID, revision));
  assertUntouched();
});

test("id ou revisão malformados nem consultam o banco", async () => {
  for (const id of [undefined, null, 5, "", "../x", [DRAFT_ID]]) await rejectsWith("invalid", publishDraft(OWNER, id));
  for (const revision of [null, "3", 1.5, -1, NaN]) await rejectsWith("invalid", publishDraft(OWNER, DRAFT_ID, revision));
  assert.equal(queries.length, 0);
});

test("rascunho inexistente ou alheio é not-found", async () => {
  await rejectsWith("not-found", publishDraft(OWNER, DRAFT_ID, 3));
  assertScopedTo(OWNER, queries[0]);
  assertUntouched();
});

test("conteúdo incompleto informa a primeira etapa com pendência", async () => {
  for (const [step, change] of [
    [0, { creatorName: "" }],
    [1, { photos: [] }],
    [2, { gifts: [gift(0, { title: "" })] }],
    [3, { letter: { message: "curta", signature: "Ana" } }],
  ]) {
    database({ row: { content: validContent(change) } });
    const error = await rejectsWith("invalid", publishDraft(OWNER, DRAFT_ID, 3));
    assert.equal(error.details?.step, step);
  }
  assertUntouched();
});

test("itens repetidos são recusados antes de gravar", async () => {
  for (const change of [{ photos: [photo(0), photo(0)] }, { gifts: [gift(0), gift(0)] }]) {
    database({ row: { content: validContent(change) } });
    await rejectsWith("invalid", publishDraft(OWNER, DRAFT_ID, 3));
  }
  assertUntouched();
});

test("foto de outra pessoa impede a publicação", async () => {
  database({ ownedImages: 1 });
  await rejectsWith("invalid", publishDraft(OWNER, DRAFT_ID, 3));
  assertUntouched();
});

test("rascunho alterado durante a publicação é conflito", async () => {
  database({ locked: false });
  await rejectsWith("conflict", publishDraft(OWNER, DRAFT_ID, 3));
  assert.deepEqual(invalidatedTags, []);
});

test("teto de presentes é explicado com o número", async () => {
  database();
  const error = await rejectsWith("invalid", publishDraft(OWNER, DRAFT_ID, 3));
  assert.match(error.message, new RegExp(String(OWNER_LIMITS.presents)));
  assert.deepEqual(invalidatedTags, []);
});

test("presente removido não é republicado", async () => {
  database({ row: { published_present_id: PRESENT_ID }, saved: savedPresent({ status: "removed" }) });
  const error = await rejectsWith("invalid", publishDraft(OWNER, DRAFT_ID, 3));
  assert.match(error.message, /removido/);
  assert.deepEqual(invalidatedTags, []);
});

test("falha do banco não invalida o cache nem vira sucesso", async () => {
  database({ saved: savedPresent() });
  answer("insert", "present_photos", new Error("banco fora"));
  await assert.rejects(publishDraft(OWNER, DRAFT_ID, 3), /banco fora/);
  assert.deepEqual(invalidatedTags, []);
});
