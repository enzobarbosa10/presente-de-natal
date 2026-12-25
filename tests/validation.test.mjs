// Regras de conteúdo do presente, usadas pelo editor e pela publicação.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITS } from "@/features/memories/constants";
import { hasErrors, normalizeContent, validateByStep } from "@/features/memories/schemas/validation";
import { gift, photo, validDraft } from "./support/fixtures.mjs";

const NOW = new Date(2026, 11, 24, 12);

/** Campos com erro, com uma mudança sobre um rascunho válido. */
function errorsWith(change) {
  return Object.keys(Object.assign({}, ...validateByStep({ ...validDraft(), ...change }, NOW))).sort();
}

test("conteúdo completo não tem erros em nenhuma etapa", () => {
  const steps = validateByStep(validDraft(), NOW);
  assert.equal(steps.length, 5);
  assert.equal(steps.some(hasErrors), false);
});

test("cada erro aparece na etapa em que se corrige", () => {
  const empty = { creatorName: "", recipientName: "", relationshipDate: "", photos: [], gifts: [], letter: { message: "", signature: "" } };
  assert.deepEqual(validateByStep(empty, NOW).map(hasErrors), [true, true, true, true, false]);
});

test("nomes: obrigatórios, entre 2 e o limite, sem contar espaços das pontas", () => {
  assert.deepEqual(errorsWith({ creatorName: "   " }), ["creatorName"]);
  assert.deepEqual(errorsWith({ recipientName: " A " }), ["recipientName"]);
  assert.deepEqual(errorsWith({ creatorName: ` ${"a".repeat(LIMITS.nameMax)} ` }), []);
  assert.deepEqual(errorsWith({ creatorName: "a".repeat(LIMITS.nameMax + 1) }), ["creatorName"]);
});

test("data: hoje vale; futura, antiga demais ou inexistente, não", () => {
  assert.deepEqual(errorsWith({ relationshipDate: "2026-12-24" }), []);
  for (const relationshipDate of ["", "2026-12-25", "1899-12-31", "2023-02-30", "24/12/2020"]) {
    assert.deepEqual(errorsWith({ relationshipDate }), ["relationshipDate"], relationshipDate);
  }
});

test("quantidade de fotos e presentes respeita os limites", () => {
  const photos = (count) => Array.from({ length: count }, (_, index) => photo(index));
  const gifts = (count) => Array.from({ length: count }, (_, index) => gift(index));
  assert.deepEqual(errorsWith({ photos: photos(LIMITS.photosMax), gifts: gifts(LIMITS.giftsMax) }), []);
  assert.deepEqual(errorsWith({ photos: photos(LIMITS.photosMax + 1) }), ["photos"]);
  assert.deepEqual(errorsWith({ gifts: gifts(LIMITS.giftsMax + 1) }), ["gifts"]);
});

test("textos: opcionais nas fotos, obrigatórios nos presentes", () => {
  assert.deepEqual(errorsWith({ photos: [photo(0, { title: "", message: "" })] }), []);
  assert.deepEqual(errorsWith({ photos: [photo(0, { title: "a".repeat(LIMITS.photoTitleMax + 1) })] }), ["photo-foto0-title"]);
  assert.deepEqual(errorsWith({ gifts: [gift(0, { title: " ", message: "" })] }), ["gift-vale0-message", "gift-vale0-title"]);
});

test("carta: tamanho mínimo, máximo e assinatura", () => {
  const letter = (message, signature = "Ana") => errorsWith({ letter: { message, signature } });
  assert.deepEqual(letter("a".repeat(LIMITS.letterMin - 1)), ["letterMessage"]);
  assert.deepEqual(letter("a".repeat(LIMITS.letterMin)), []);
  assert.deepEqual(letter("a".repeat(LIMITS.letterMax + 1)), ["letterMessage"]);
  assert.deepEqual(letter("a".repeat(LIMITS.letterMin), " "), ["letterSignature"]);
});

test("normalizeContent apara textos, renumera e deixa só o conteúdo", () => {
  const content = normalizeContent({
    ...validDraft(),
    creatorName: " Ana ",
    photos: [photo(5, { title: " praia " }), photo(9)],
    letter: { message: " oi ", signature: " A " },
  });
  assert.equal(content.creatorName, "Ana");
  assert.equal(content.photos[0].title, "praia");
  assert.deepEqual(content.photos.map((item) => item.position), [0, 1]);
  assert.deepEqual(content.letter, { message: "oi", signature: "A" });
  assert.equal("revision" in content, false);
});
