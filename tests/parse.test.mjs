// Leitura defensiva de rascunhos e presentes armazenados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDraft, parsePresent } from "@/features/memories/schemas/parse";
import { validDraft } from "./support/fixtures.mjs";

test("rascunho válido passa sem perdas", () => {
  const draft = validDraft();
  assert.deepEqual(parseDraft(draft), draft);
});

test("sem id ou sem ser objeto, não há rascunho", () => {
  for (const value of [null, undefined, "texto", 1, [], {}, { id: 5 }]) assert.equal(parseDraft(value), null);
});

test("campos ausentes ou de tipo errado viram valores seguros", () => {
  const draft = parseDraft({
    id: "rascunho1",
    creatorName: 1,
    recipientName: null,
    revision: Infinity,
    photos: "nada",
    gifts: {},
    letter: [],
    publishedPresentId: 3,
  });
  assert.equal(draft.creatorName, "");
  assert.equal(draft.recipientName, "");
  assert.equal(draft.revision, 0);
  assert.equal(draft.publishedPresentId, null);
  assert.deepEqual(draft.photos, []);
  assert.deepEqual(draft.gifts, []);
  assert.deepEqual(draft.letter, { message: "", signature: "" });
});

test("etapa do editor fica entre 0 e 4", () => {
  const step = (editorStep) => parseDraft({ id: "rascunho1", editorStep }).editorStep;
  assert.deepEqual([-3, 2.9, 99, "2"].map(step), [0, 2, 4, 0]);
});

test("fotos incompletas são descartadas e as demais seguem a posição", () => {
  const { photos } = parseDraft({
    id: "rascunho1",
    photos: [{ id: "b", imageId: "ib", position: 1 }, null, { id: "semImagem" }, { id: "a", imageId: "ia", position: 0 }],
  });
  assert.deepEqual(photos.map((photo) => photo.id), ["a", "b"]);
  assert.equal(photos[0].title, "");
});

test("tipo de presente desconhecido vira bilhete", () => {
  const { gifts } = parseDraft({ id: "rascunho1", gifts: [{ id: "g1", type: "constructor" }, { id: "g2", type: "pista" }] });
  assert.deepEqual(gifts.map((gift) => gift.type), ["bilhete", "pista"]);
});

test("campos desconhecidos não passam adiante", () => {
  const draft = parseDraft({ ...validDraft(), ownerId: "outra-pessoa", plan: "completo" });
  assert.equal("ownerId" in draft, false);
  assert.equal("plan" in draft, false);
});

test("presente exige id e nomes", () => {
  assert.equal(parsePresent({ id: "presente1", creatorName: "Ana" }), null);
  const present = parsePresent({ ...validDraft(), id: "presente1" });
  assert.equal(present.schemaVersion, 1);
  assert.equal(present.recipientName, "Bia Lima");
});
