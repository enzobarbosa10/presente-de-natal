import type { ComponentType } from "react";

/**
 * Modalidades de presente digital. Para adicionar uma nova experiência:
 * 1. inclua o identificador aqui;
 * 2. registre os metadados em `registry.ts`;
 * 3. crie um módulo em `features/<experiencia>` que implemente
 *    `GiftExperienceModule` (configuração, editor e visualização próprios).
 */
export const GIFT_EXPERIENCE_TYPES = ["memory-tree", "word-bouquet"] as const;
export type GiftExperienceType = (typeof GIFT_EXPERIENCE_TYPES)[number];

export function isGiftExperienceType(value: unknown): value is GiftExperienceType {
  return typeof value === "string" && (GIFT_EXPERIENCE_TYPES as readonly string[]).includes(value);
}

/** Metadados de vitrine: seguros para importar em Server Components. */
export interface GiftExperienceInfo {
  type: GiftExperienceType;
  name: string;
  description: string;
  /** Rota do editor/criação. null enquanto a experiência ainda não tem página. */
  editorPath: string | null;
  /** Rota da versão publicada. null enquanto a experiência ainda não tem página. */
  viewPath: ((id: string) => string) | null;
}

export interface GiftExperienceEditorProps<TConfig> {
  initialConfig: TConfig;
}

export interface GiftExperienceViewerProps<TConfig> {
  config: TConfig;
}

/**
 * Contrato de cada experiência. A prévia do editor e a página final usam o
 * mesmo `Viewer`, garantindo que a pessoa veja exatamente o que vai enviar.
 */
export interface GiftExperienceModule<TType extends GiftExperienceType, TConfig> {
  type: TType;
  defaultConfig: () => TConfig;
  /** Leitura defensiva de dados persistidos; null quando inválidos. */
  parseConfig: (value: unknown) => TConfig | null;
  Editor: ComponentType<GiftExperienceEditorProps<TConfig>>;
  Viewer: ComponentType<GiftExperienceViewerProps<TConfig>>;
}
