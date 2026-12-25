// Dublê de next/cache: registra as etiquetas invalidadas.
export const invalidatedTags = [];

export function resetCache() {
  invalidatedTags.length = 0;
}

export function revalidateTag(tag) {
  invalidatedTags.push(tag);
}

export const updateTag = revalidateTag;
export function revalidatePath() {}
export function cacheTag() {}
export function cacheLife() {}
