import type { ComponentProps } from "react";

type BlobImageProps = Omit<ComponentProps<"img">, "src" | "alt"> & { src: string; alt: string };

/**
 * Foto servida direto do Vercel Blob. O next/image não se aplica aqui: o arquivo
 * já foi redimensionado e comprimido no navegador antes de ser enviado.
 */
export function BlobImage({ src, alt, ...props }: BlobImageProps) {
  // eslint-disable-next-line @next/next/no-img-element -- arquivo já otimizado via Canvas antes do envio
  return <img src={src} alt={alt} decoding="async" draggable={false} {...props} />;
}
