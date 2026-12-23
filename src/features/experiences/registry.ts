import type { GiftExperienceInfo, GiftExperienceType } from "./types";

/**
 * Catálogo das modalidades de presente. Uma tela de escolha só precisa
 * percorrer `listGiftExperiences()` — não conhece detalhes de cada uma.
 */
export const GIFT_EXPERIENCES: Record<GiftExperienceType, GiftExperienceInfo> = {
  "memory-tree": {
    type: "memory-tree",
    name: "Árvore de Memórias",
    description: "Uma árvore de Natal interativa com fotos, presentes e uma carta especial.",
    editorPath: "/criar",
    viewPath: (id) => `/presente/${id}`,
  },
  "word-bouquet": {
    type: "word-bouquet",
    name: "Buquê de Palavras",
    description: "Um buquê animado desenhado por milhares de letras, com as palavras que você escolher.",
    editorPath: "/buque",
    viewPath: (id) => `/buque/${id}`,
  },
};

export function listGiftExperiences(): GiftExperienceInfo[] {
  return Object.values(GIFT_EXPERIENCES);
}

export function getGiftExperience(type: GiftExperienceType): GiftExperienceInfo {
  return GIFT_EXPERIENCES[type];
}
