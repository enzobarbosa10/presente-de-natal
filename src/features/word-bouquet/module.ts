import type { GiftExperienceModule } from "@/features/experiences/types";
import { WordBouquetStudio } from "./components/word-bouquet-studio";
import { WordBouquetViewer } from "./components/word-bouquet-viewer";
import { createDefaultBouquetConfig, parseWordBouquetConfig } from "./schemas/validation";
import type { WordBouquetConfig } from "./types";

/** Buquê de Palavras como modalidade de presente (configuração, editor e visualização próprios). */
export const wordBouquetExperience: GiftExperienceModule<"word-bouquet", WordBouquetConfig> = {
  type: "word-bouquet",
  defaultConfig: createDefaultBouquetConfig,
  parseConfig: parseWordBouquetConfig,
  Editor: WordBouquetStudio,
  Viewer: WordBouquetViewer,
};
