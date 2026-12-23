import type { ComponentProps } from "react";

type BlobImageProps = Omit<ComponentProps<"img">, "src" | "alt"> & { src: string; alt: string };

/**
 * Imagem servida a partir de object URLs (blob:) gerados localmente.
 * O next/image não se aplica aqui: não há servidor para otimizar o arquivo,
 * que já foi redimensionado e comprimido no navegador antes de ser salvo.
 */
export function BlobImage({ src, alt, ...props }: BlobImageProps) {
  // eslint-disable-next-line @next/next/no-img-element -- blob: URL local, já otimizado via Canvas
  return <img src={src} alt={alt} decoding="async" draggable={false} {...props} />;
}
