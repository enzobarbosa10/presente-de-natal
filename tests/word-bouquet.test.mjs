// Palavras do buquê: normalização, validação e leitura defensiva.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WORDS, WORD_LIMITS } from "@/features/word-bouquet/constants";
import {
  createDefaultBouquetConfig,
  normalizeWord,
  parseWordBouquetConfig,
  validateWord,
  validateWords,
} from "@/features/word-bouquet/schemas/validation";

test("normalizeWord remove invisíveis e junta espaços", () => {
  assert.equal(normalizeWord("  amor\u200b   da  \u202evida "), "amor da vida");
});

test("palavra precisa de letra ou número e respeita o limite em caracteres visíveis", () => {
  assert.equal(validateWord("amor"), null);
  assert.equal(validateWord("2026"), null);
  assert.equal(validateWord("a" + "💐".repeat(WORD_LIMITS.max - 1)), null);
  for (const word of ["", "   ", "\u200b", "!!!", "a".repeat(WORD_LIMITS.max + 1)]) assert.ok(validateWord(word), word);
});

test("campos vazios assumem a palavra padrão; inválidos geram erro na região", () => {
  const { words, errors } = validateWords({ rose: " Ana ", light: "", paper: "***", leaf: " ", butterfly: "voa" });
  assert.deepEqual(words, { ...DEFAULT_WORDS, rose: "Ana", butterfly: "voa" });
  assert.deepEqual(Object.keys(errors), ["paper"]);
});

test("configuração sem palavras é recusada", () => {
  for (const value of [null, undefined, "x", {}, { words: null }, { words: "rose" }]) {
    assert.equal(parseWordBouquetConfig(value), null);
  }
});

test("configuração só guarda regiões conhecidas e palavras válidas", () => {
  const config = parseWordBouquetConfig({
    schemaVersion: 9,
    extra: 1,
    words: { rose: "Bia", leaf: 42, paper: "a".repeat(500), intrusa: "x" },
  });
  assert.deepEqual(config, { schemaVersion: 1, words: { ...DEFAULT_WORDS, rose: "Bia" } });
});

test("a configuração padrão é uma cópia nova a cada chamada", () => {
  const config = createDefaultBouquetConfig();
  config.words.rose = "mudou";
  assert.equal(createDefaultBouquetConfig().words.rose, DEFAULT_WORDS.rose);
});
