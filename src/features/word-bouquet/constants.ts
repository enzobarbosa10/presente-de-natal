import type { BouquetRegion, BouquetWords } from "./types";

/** Imagem de referência local. Substitua o arquivo para mudar o buquê. */
export const DEFAULT_REFERENCE_SRC = "/images/buque.png";

export const DEFAULT_WORDS: BouquetWords = {
  rose: "rose",
  light: "lily & bloom",
  paper: "paper",
  leaf: "leaf",
  butterfly: "morpho & fly",
};

export const WORD_LIMITS = {
  min: 1,
  max: 24,
} as const;

export interface RegionInfo {
  label: string;
  hint: string;
  /** Cor de referência usada só na interface (amostra ao lado do campo). */
  swatch: string;
}

export const REGION_INFO: Record<BouquetRegion, RegionInfo> = {
  rose: { label: "Flores rosas e vermelhas", hint: "rose", swatch: "#e0355a" },
  light: { label: "Flores claras", hint: "lily & bloom", swatch: "#f3e6dc" },
  paper: { label: "Papel do buquê", hint: "paper", swatch: "#c9a26f" },
  leaf: { label: "Folhas", hint: "leaf", swatch: "#3f9a5a" },
  butterfly: { label: "Borboleta", hint: "morpho & fly", swatch: "#3d8bff" },
};

/** Ordem dos campos no editor. */
export const REGION_ORDER: readonly BouquetRegion[] = ["rose", "light", "paper", "leaf", "butterfly"];
