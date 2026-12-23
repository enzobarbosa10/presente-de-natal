"use client";

import { useEffect, useState } from "react";
import { imageRepository } from "../services";
import { cachedImage } from "../services/image-cache";

export type ImageVariant = "full" | "thumb";

export interface ImageUrlsState {
  urls: ReadonlyMap<string, string>;
  /** Ids que não foram encontrados no armazenamento. */
  missing: ReadonlySet<string>;
  loading: boolean;
}

const EMPTY: ImageUrlsState = { urls: new Map(), missing: new Set(), loading: false };

function fromCache(ids: readonly string[], variant: ImageVariant): { urls: Map<string, string>; pending: string[] } {
  const urls = new Map<string, string>();
  const pending: string[] = [];
  for (const id of ids) {
    const image = cachedImage(id);
    if (image) urls.set(id, variant === "full" ? image.fullUrl : image.thumbUrl);
    else pending.push(id);
  }
  return { urls, pending };
}

/**
 * Resolve imageIds nas URLs públicas das imagens. As já conhecidas (enviadas
 * nesta sessão ou entregues pelo servidor) aparecem na hora; as demais são
 * buscadas em lote, sem "piscar" as que já estão na tela.
 */
export function useImageUrls(imageIds: readonly string[], variant: ImageVariant): ImageUrlsState {
  const key = imageIds.join("|");
  const [resolved, setResolved] = useState<{ key: string; missing: ReadonlySet<string> } | null>(null);

  useEffect(() => {
    const ids = key ? key.split("|") : [];
    const { pending } = fromCache(ids, variant);
    if (pending.length === 0) return;
    let cancelled = false;
    imageRepository
      .resolveImages(pending)
      .then((found) => {
        if (!cancelled) setResolved({ key, missing: new Set(pending.filter((id) => !found.has(id))) });
      })
      .catch(() => {
        if (!cancelled) setResolved({ key, missing: new Set(pending) });
      });
    return () => {
      cancelled = true;
    };
  }, [key, variant]);

  if (!key) return EMPTY;
  const { urls, pending } = fromCache(imageIds, variant);
  const done = resolved?.key === key;
  return {
    urls,
    missing: done ? resolved.missing : new Set(),
    loading: pending.length > 0 && !done,
  };
}
