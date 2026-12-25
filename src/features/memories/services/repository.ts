import type { Draft, ImageInfo, Present } from "../types";

export interface LoadDraftOptions {
  /** Rascunho de edição daquele presente (criado a partir dele na primeira vez). */
  presentId?: string | null;
  /** Um rascunho específico da própria pessoa. */
  draftId?: string | null;
}

/**
 * Contratos de persistência usados pelas telas e hooks. A implementação atual
 * (remote-repository) fala com a API do site; as telas não sabem disso.
 */
export interface MemoriesRepository {
  /** Sem opções, retoma o rascunho não publicado mais recente da pessoa logada. */
  loadDraft(options?: LoadDraftOptions): Promise<Draft | null>;
  /**
   * Grava o rascunho se `draft.revision` corresponder à revisão armazenada.
   * Lança StorageError("conflict") quando outra aba ou aparelho gravou antes.
   */
  saveDraft(draft: Draft, options?: { keepalive?: boolean }): Promise<{ revision: number; updatedAt: string }>;
  deleteDraft(id: string): Promise<void>;
  /**
   * Publica o rascunho já gravado; o servidor valida e devolve o presente.
   * Com `expectedRevision`, lança StorageError("conflict") se a versão gravada
   * não for a que a pessoa está vendo.
   */
  publishDraft(draftId: string, expectedRevision?: number): Promise<{ present: Present; updated: boolean }>;
}

export interface ImageRepository {
  /** Valida, comprime no navegador e envia direto ao armazenamento. Retorna o imageId. */
  uploadImage(file: File): Promise<string>;
  /** URLs das imagens (ids desconhecidos ficam de fora do mapa). */
  resolveImages(imageIds: readonly string[]): Promise<Map<string, ImageInfo>>;
  /** Apaga imagens que não são mais usadas por nenhum rascunho ou presente. */
  deleteImages(imageIds: readonly string[]): Promise<void>;
}
