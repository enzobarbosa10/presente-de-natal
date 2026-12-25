// Dublê de next/navigation: sinais internos do Next são erros com `digest`.
export function unstable_rethrow(error) {
  if (typeof error?.digest === "string" && error.digest.startsWith("NEXT_")) throw error;
}
