import { DEFAULT_WORDS, WORD_LIMITS } from "../constants";
import {
  BOUQUET_REGIONS,
  type BouquetWordErrors,
  type BouquetWords,
  type WordBouquetConfig,
} from "../types";

/**
 * Caracteres de controle e invisíveis que quebrariam a composição, e surrogates
 * soltos (metade de um emoji), que o jsonb do Postgres recusa.
 */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ud800-\udfff]/gu;

/** Remove caracteres invisíveis e normaliza espaços. */
export function normalizeWord(value: string): string {
  return value.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim();
}

/** Número de caracteres visíveis (pontos de código, não unidades UTF-16). */
export function wordLength(value: string): number {
  return Array.from(value).length;
}

export function validateWord(value: string): string | null {
  const word = normalizeWord(value);
  if (wordLength(word) < WORD_LIMITS.min) return "Escreva pelo menos uma letra.";
  if (wordLength(word) > WORD_LIMITS.max) return `Use no máximo ${WORD_LIMITS.max} caracteres.`;
  if (!/[\p{L}\p{N}]/u.test(word)) return "Use pelo menos uma letra ou número.";
  return null;
}

/**
 * Valida as palavras do formulário. Campos vazios são opcionais: assumem a
 * palavra padrão da região.
 */
export function validateWords(input: BouquetWords): { words: BouquetWords; errors: BouquetWordErrors } {
  const words = { ...DEFAULT_WORDS };
  const errors: BouquetWordErrors = {};
  for (const region of BOUQUET_REGIONS) {
    const normalized = normalizeWord(input[region] ?? "");
    if (!normalized) continue;
    const error = validateWord(normalized);
    if (error) errors[region] = error;
    else words[region] = normalized;
  }
  return { words, errors };
}

export function wordsKey(words: BouquetWords): string {
  return BOUQUET_REGIONS.map((region) => words[region]).join("\u0001");
}

/** Leitura defensiva de uma configuração persistida. */
export function parseWordBouquetConfig(value: unknown): WordBouquetConfig | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = (value as Record<string, unknown>).words;
  if (typeof raw !== "object" || raw === null) return null;
  const input = { ...DEFAULT_WORDS };
  for (const region of BOUQUET_REGIONS) {
    const word = (raw as Record<string, unknown>)[region];
    if (typeof word === "string") input[region] = word;
  }
  const { words } = validateWords(input);
  return { schemaVersion: 1, words };
}

export function createDefaultBouquetConfig(): WordBouquetConfig {
  return { schemaVersion: 1, words: { ...DEFAULT_WORDS } };
}
