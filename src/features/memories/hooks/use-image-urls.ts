"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { imageRepository } from "../services";
import { cachedImage } from "../services/image-cache";
import type { ImageInfo } from "../types";

export type ImageVariant = "full" | "thumb";

export interface ImageUrlsState {
  urls: ReadonlyMap<string, string>;
  /** Ids que não foram encontrados no armazenamento. */
  missing: ReadonlySet<string>;
  loading: boolean;
}

/**
 * Imagens já entregues pelo servidor para esta página. Vêm por contexto, e não
 * pelo cache do módulo: no servidor ele é compartilhado entre visitantes e
 * cresceria a cada presente aberto.
 */
export const KnownImagesContext = createContext<Readonly<Record<string, ImageInfo>>>({});

const EMPTY: ImageUrlsState = { urls: new Map(), missing: new Set(), loading: false };

function fromCache(
  ids: readonly string[],
  variant: ImageVariant,
  known: Readonly<Record<string, ImageInfo>>,
): { urls: Map<string, string>; pending: string[] } {
  const urls = new Map<string, string>();
  const pending: string[] = [];
  for (const id of ids) {
    const image = known[id] ?? cachedImage(id);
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
  const known = useContext(KnownImagesContext);
  const key = imageIds.join("|");
  const [resolved, setResolved] = useState<{ key: string; missing: ReadonlySet<string> } | null>(null);

  useEffect(() => {
    const ids = key ? key.split("|") : [];
    const { pending } = fromCache(ids, variant, known);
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
  }, [key, variant, known]);

  if (!key) return EMPTY;
  const { urls, pending } = fromCache(imageIds, variant, known);
  const done = resolved?.key === key;
  return {
    urls,
    missing: done ? resolved.missing : new Set(),
    loading: pending.length > 0 && !done,
  };
}
