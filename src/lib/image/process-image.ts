/**
 * Validação, redimensionamento e compressão de imagens no navegador (Canvas API).
 *
 * Geramos duas versões:
 * - full: até 1600 px no maior lado, exibida ao ampliar a foto;
 * - thumb: até 480 px, usada dentro das bolas da árvore (carrega rápido no celular).
 * A proporção original é sempre preservada; o recorte circular é feito no CSS.
 */

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

const FULL_MAX_SIDE = 1600;
const THUMB_MAX_SIDE = 480;
const FULL_QUALITY = 0.82;
const THUMB_QUALITY = 0.78;

export class ImageProcessingError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ImageProcessingError";
  }
}

export interface ProcessedImage {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

export function validateImageFile(file: File, maxBytes: number): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `"${file.name}" não é um formato aceito. Use JPEG, PNG ou WebP.`;
  }
  if (file.size === 0) return `"${file.name}" está vazio ou corrompido.`;
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / 1024 / 1024);
    return `"${file.name}" é maior que ${mb} MB. Escolha uma imagem menor.`;
  }
  return null;
}

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: File): Promise<Decoded> {
  // createImageBitmap respeita a orientação EXIF (fotos de celular "deitadas").
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Alguns navegadores falham com certos arquivos; tentamos via <img> abaixo.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => undefined };
  } catch (error) {
    throw new ImageProcessingError(`Não conseguimos ler "${file.name}". O arquivo pode estar corrompido.`, {
      cause: error,
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function render(decoded: Decoded, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
  const width = Math.max(1, Math.round(decoded.width * scale));
  const height = Math.max(1, Math.round(decoded.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new ImageProcessingError("Seu navegador não permitiu processar a imagem.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(decoded.source, 0, 0, width, height);

  // WebP comprime melhor; navegadores sem suporte devolvem PNG, então caímos para JPEG.
  const webp = await canvasToBlob(canvas, "image/webp", quality);
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await canvasToBlob(canvas, "image/jpeg", quality);
  if (!jpeg) throw new ImageProcessingError("Não foi possível comprimir a imagem.");
  return jpeg;
}

export async function processImage(file: File): Promise<ProcessedImage> {
  const decoded = await decode(file);
  try {
    if (decoded.width < 1 || decoded.height < 1) {
      throw new ImageProcessingError(`"${file.name}" não parece ser uma imagem válida.`);
    }
    const full = await render(decoded, FULL_MAX_SIDE, FULL_QUALITY);
    const thumb = await render(decoded, THUMB_MAX_SIDE, THUMB_QUALITY);
    return { full, thumb, width: decoded.width, height: decoded.height };
  } finally {
    decoded.release();
  }
}
