import type { GiftType } from "./types";

/** Limites de conteúdo. Os máximos correspondem ao plano "Completo". */
export const LIMITS = {
  nameMax: 40,
  photosMin: 1,
  photosMax: 12,
  photoTitleMax: 60,
  photoMessageMax: 160,
  giftsMin: 1,
  giftsMax: 5,
  giftTitleMax: 60,
  giftMessageMax: 280,
  letterMin: 20,
  letterMax: 1500,
  signatureMax: 60,
  /** Tamanho máximo do arquivo original aceito no upload (antes da compressão). */
  uploadMaxBytes: 20 * 1024 * 1024,
} as const;

/** Planos de demonstração (sem cobrança real nesta versão). */
export const PLANS = [
  {
    id: "para-sempre",
    name: "Para Sempre",
    price: "R$ 9,99",
    photos: 6,
    gifts: 3,
    features: [
      "Até 6 fotografias",
      "Até 3 presentes",
      "Carta personalizada",
      "Árvore interativa",
      "Compartilhamento por link",
    ],
  },
  {
    id: "completo",
    name: "Completo",
    price: "R$ 19,99",
    photos: 12,
    gifts: 5,
    features: [
      "Até 12 fotografias",
      "Até 5 presentes",
      "Carta personalizada",
      "Árvore interativa",
      "Abertura com a árvore de palavras se formando",
      "Mais possibilidades de personalização",
      "Compartilhamento por link",
    ],
  },
] as const;

export type Plan = (typeof PLANS)[number];

/**
 * O plano é deduzido do conteúdo: cabe no "Para Sempre" se não passar dos
 * limites dele; senão, é "Completo".
 */
export function planFor(content: { photos: readonly unknown[]; gifts: readonly unknown[] }): Plan {
  const basic = PLANS[0];
  return content.photos.length <= basic.photos && content.gifts.length <= basic.gifts ? basic : PLANS[1];
}

export interface GiftTypeInfo {
  label: string;
  description: string;
  titlePlaceholder: string;
  messagePlaceholder: string;
}

export const GIFT_TYPE_INFO: Record<GiftType, GiftTypeInfo> = {
  vale: {
    label: "Vale",
    description: "Algo que a pessoa pode resgatar com você.",
    titlePlaceholder: "Um jantar preparado por mim",
    messagePlaceholder: "Válido para qualquer noite em que você quiser ser mimada(o).",
  },
  bilhete: {
    label: "Bilhete",
    description: "Um recado curto, direto do coração.",
    titlePlaceholder: "Obrigado por fazer meus dias melhores",
    messagePlaceholder: "Você deixa tudo mais leve, até as segundas-feiras.",
  },
  promessa: {
    label: "Promessa",
    description: "Um compromisso para o futuro de vocês.",
    titlePlaceholder: "Viajar com você para um lugar novo",
    messagePlaceholder: "Ainda este ano, para um lugar que nenhum de nós conhece.",
  },
  pista: {
    label: "Pista",
    description: "Um mistério que leva a uma surpresa.",
    titlePlaceholder: "Nosso próximo encontro começa com uma surpresa",
    messagePlaceholder: "Separe o sábado à tarde. Use roupa confortável.",
  },
};

export const EDITOR_STEPS = [
  {
    key: "casal",
    title: "O casal",
    description: "Conte quem está presenteando, quem vai receber e quando tudo começou.",
  },
  {
    key: "fotos",
    title: "Fotografias",
    description: "Escolha as lembranças que vão virar bolas na árvore. Cada foto pode ter um título e uma frase.",
  },
  {
    key: "presentes",
    title: "Presentes",
    description: "Pequenos vales, bilhetes, promessas e pistas que ficam embaixo da árvore.",
  },
  {
    key: "carta",
    title: "Carta da estrela",
    description: "A mensagem especial que aparece quando a estrela do topo é tocada.",
  },
  {
    key: "revisao",
    title: "Revisão",
    description: "Confira tudo antes de finalizar. Você ainda pode voltar e ajustar.",
  },
] as const;

export type EditorStepKey = (typeof EDITOR_STEPS)[number]["key"];
