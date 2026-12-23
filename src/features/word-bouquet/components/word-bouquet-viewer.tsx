"use client";

import type { GiftExperienceViewerProps } from "@/features/experiences/types";
import type { WordBouquetConfig } from "../types";
import { WordBouquetView } from "./word-bouquet-view";

/** Visualização final de um buquê publicado. */
export function WordBouquetViewer({ config }: GiftExperienceViewerProps<WordBouquetConfig>) {
  return <WordBouquetView words={config.words} caption="um buquê de palavras para você" />;
}
