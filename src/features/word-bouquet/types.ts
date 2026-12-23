/**
 * Modelo de dados do Buquê de Palavras.
 *
 * O buquê é dividido em regiões visuais; cada região é "escrita" com uma
 * palavra. As regiões vêm da classificação por cor (engine/color.ts) e são
 * independentes da renderização.
 */

export const BOUQUET_REGIONS = ["rose", "light", "paper", "leaf", "butterfly"] as const;
export type BouquetRegion = (typeof BOUQUET_REGIONS)[number];

/** Palavra usada em cada região. */
export type BouquetWords = Record<BouquetRegion, string>;

/** Configuração persistida de um buquê publicado. */
export interface WordBouquetConfig {
  schemaVersion: 1;
  words: BouquetWords;
}

/** Erros de validação indexados pela região. */
export type BouquetWordErrors = Partial<Record<BouquetRegion, string>>;
