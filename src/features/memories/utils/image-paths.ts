/**
 * Caminhos das fotos no Blob: `images/{id}-{full|thumb}.{webp|jpg}`. No upload o
 * Blob acrescenta `-sufixo` aleatório antes da extensão. O id no caminho é o que
 * prova que a URL é daquela imagem, e não da foto de outra pessoa.
 */
const UPLOAD_PATH = /^\/?images\/[a-zA-Z0-9]{16}-(?:full|thumb)\.(?:webp|jpg)$/;
const IMAGE_PATH = /^\/?images\/([a-zA-Z0-9]{16})-(full|thumb)(?:-[a-zA-Z0-9]+)?\.(?:webp|jpg)$/;

/** O caminho (com ou sem "/" inicial) é da imagem `id`, nesta variante? */
export function isImagePathFor(pathname: string, id: string, variant: "full" | "thumb"): boolean {
  const match = IMAGE_PATH.exec(pathname);
  return match !== null && match[1] === id && match[2] === variant;
}

/** Caminho que o navegador pode pedir para enviar (ainda sem o sufixo do Blob). */
export function isUploadPath(pathname: string): boolean {
  return UPLOAD_PATH.test(pathname);
}
