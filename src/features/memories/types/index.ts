/**
 * Modelo de dados do produto.
 *
 * O conteúdo do presente (PresentContent) é compartilhado entre o rascunho
 * (editável, local) e o presente publicado (versão final identificada por ID).
 * Esses tipos já estão no formato esperado por uma futura API/banco de dados.
 */

export const GIFT_TYPES = ["vale", "bilhete", "promessa", "pista"] as const;
export type GiftType = (typeof GIFT_TYPES)[number];

export interface Photo {
  id: string;
  /** Referência ao arquivo no armazenamento de imagens (IndexedDB hoje, storage amanhã). */
  imageId: string;
  /** Opcional: string vazia quando não preenchido. */
  title: string;
  /** Opcional: string vazia quando não preenchido. */
  message: string;
  position: number;
}

export interface Gift {
  id: string;
  type: GiftType;
  title: string;
  message: string;
  position: number;
}

export interface Letter {
  message: string;
  signature: string;
}

export interface PresentContent {
  creatorName: string;
  recipientName: string;
  /** Data no formato ISO de calendário (AAAA-MM-DD), sem fuso horário. */
  relationshipDate: string;
  photos: Photo[];
  gifts: Gift[];
  letter: Letter;
}

export interface Draft extends PresentContent {
  id: string;
  /**
   * Revisão incrementada a cada gravação. Serve para detectar quando outra aba
   * gravou uma versão mais recente e evitar sobrescrevê-la.
   */
  revision: number;
  /** Última etapa visitada no editor, para retomar de onde parou. */
  editorStep: number;
  /** Preenchido depois da primeira publicação; permite atualizar o mesmo presente. */
  publishedPresentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Present extends PresentContent {
  id: string;
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
}

/** Imagem já enviada ao armazenamento online (duas versões comprimidas). */
export interface ImageInfo {
  id: string;
  fullUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
}

/** Presente publicado com as URLs das fotos, como a página pública recebe. */
export interface PresentWithImages {
  present: Present;
  images: Record<string, ImageInfo>;
}

/** Resumo exibido em "Meus presentes". */
export interface PresentSummary {
  id: string;
  recipientName: string;
  creatorName: string;
  photoCount: number;
  coverThumbUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Erros de validação indexados pelo id do campo no formulário. */
export type FieldErrors = Record<string, string>;
