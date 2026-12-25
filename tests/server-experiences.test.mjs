// Publicação e remoção de buquês (e de presentes, que seguem a mesma regra).
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WORDS } from "@/features/word-bouquet/constants";
import { createExperience, getPublicExperience, listOwnerExperiences, removeExperience } from "@/server/experiences";
import { OWNER_LIMITS } from "@/server/limits";
import { removePresent } from "@/server/presents";
import { OWNER, PRESENT_ID } from "./support/fixtures.mjs";
import { answer, executed, queries } from "./support/neon.mjs";
import { invalidatedTags } from "./support/next-cache.mjs";
import { assertScopedTo, assertUntouched, rejectsWith, resetServer } from "./support/server.mjs";

const NOW = new Date("2026-12-24T12:00:00Z");
const bouquet = (change = {}) => ({ type: "word-bouquet", config: { words: { rose: "Bia" } }, ...change });

beforeEach(resetServer);

test("cria o buquê com a configuração já normalizada", async () => {
  answer("insert", "experiences", [{ created_at: NOW, updated_at: NOW }]);
  const record = await createExperience(OWNER, bouquet());
  assert.equal(record.type, "word-bouquet");
  assert.deepEqual(record.config, { schemaVersion: 1, words: { ...DEFAULT_WORDS, rose: "Bia" } });
  assert.equal(record.createdAt, NOW.toISOString());
  const [query] = executed("insert", "experiences");
  assertScopedTo(OWNER, query);
  assert.ok(query.params.includes(record.id));
});

test("tipo desconhecido é recusado, inclusive nomes herdados de Object", async () => {
  for (const type of ["constructor", "toString", "hasOwnProperty", "__proto__", "memory-tree", "", null, ["word-bouquet"]]) {
    await rejectsWith("invalid", createExperience(OWNER, bouquet({ type })));
  }
  assertUntouched();
});

test("configuração inválida é recusada", async () => {
  for (const config of [undefined, null, "rose", {}, { words: 1 }]) {
    await rejectsWith("invalid", createExperience(OWNER, bouquet({ config })));
  }
  await rejectsWith("invalid", createExperience(OWNER, null));
  assertUntouched();
});

test("teto de buquês é explicado com o número", async () => {
  // No teto, o próprio insert não grava nenhuma linha.
  const error = await rejectsWith("invalid", createExperience(OWNER, bouquet()));
  assert.match(error.message, new RegExp(String(OWNER_LIMITS.experiences)));
});

test("leitura pública: id malformado nem consulta; linha corrompida não abre", async () => {
  assert.equal(await getPublicExperience("word-bouquet", "../x"), null);
  assert.equal(queries.length, 0);
  answer("select", "experiences", [{ config: "quebrado", created_at: NOW, updated_at: NOW }]);
  assert.equal(await getPublicExperience("word-bouquet", "buque1234567"), null);
  answer("select", "experiences", [{ config: { words: {} }, created_at: NOW, updated_at: NOW }]);
  assert.deepEqual((await getPublicExperience("word-bouquet", "buque1234567")).config.words, DEFAULT_WORDS);
});

test("lista só tipos conhecidos", async () => {
  answer("select", "experiences", [
    { id: "buque1", type: "word-bouquet", created_at: NOW },
    { id: "outro1", type: "constructor", created_at: NOW },
  ]);
  assert.deepEqual((await listOwnerExperiences(OWNER)).map((item) => item.id), ["buque1"]);
  assertScopedTo(OWNER, queries[0]);
});

for (const [name, remove, table] of [
  ["buquê", removeExperience, "experiences"],
  ["presente", removePresent, "presents"],
]) {
  test(`remover ${name}: marca como removido, sem apagar, e invalida o link`, async () => {
    answer("update", table, [{ id: PRESENT_ID }]);
    await remove(OWNER, PRESENT_ID);
    const [query] = executed("update", table);
    assertScopedTo(OWNER, query);
    assert.match(query.text, /'removed'/);
    assert.equal(queries.some((item) => item.text.includes("delete from")), false);
    assert.ok(invalidatedTags.some((tag) => tag.endsWith(`:${PRESENT_ID}`)));
  });

  test(`remover ${name} inexistente ou alheio é not-found`, async () => {
    await rejectsWith("not-found", remove(OWNER, PRESENT_ID));
    assert.deepEqual(invalidatedTags, []);
    await rejectsWith("not-found", remove(OWNER, "../x"));
    assert.equal(executed("update", table).length, 1);
  });
}
