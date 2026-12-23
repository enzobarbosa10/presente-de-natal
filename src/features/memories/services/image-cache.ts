import type { ImageInfo } from "../types";

/**
 * Cache das URLs das imagens no navegador. A página pública já chega com as
 * URLs do servidor (`primeImages`), e o editor guarda as que acabou de enviar:
 * assim a maioria das exibições não precisa de nenhuma requisição extra.
 */
const cache = new Map<string, ImageInfo>();

export function primeImages(images: Iterable<ImageInfo>): void {
  for (const image of images) cache.set(image.id, image);
}

export function cachedImage(id: string): ImageInfo | undefined {
  return cache.get(id);
}
