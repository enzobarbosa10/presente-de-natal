"use client";

import { ChevronLeft, ChevronRight, ImageOff, LoaderCircle } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { BlobImage } from "@/components/ui/blob-image";
import { useImageUrls } from "@/features/memories/hooks/use-image-urls";
import type { Photo } from "@/features/memories/types";

interface PhotoModalProps {
  photos: readonly Photo[];
  index: number | null;
  onNavigate: (index: number) => void;
  onClose: () => void;
}

/** Lembrança ampliada: foto em resolução maior, título, frase e navegação entre fotos. */
export function PhotoModal({ photos, index, onNavigate, onClose }: PhotoModalProps) {
  const photo = index !== null ? photos[index] : undefined;
  const { urls, loading } = useImageUrls(photo ? [photo.imageId] : [], "full");
  const url = photo ? urls.get(photo.imageId) : undefined;
  const title = photo?.title.trim() || `Lembrança ${index !== null ? index + 1 : ""}`;

  return (
    <Modal open={photo !== undefined} onClose={onClose} title={title} hideTitle size="lg">
      {photo && index !== null ? (
        <div>
          <div
            className={`flex w-full items-center justify-center overflow-hidden rounded-t-3xl bg-night ${url ? "" : "aspect-[4/3]"}`}
          >
            {url ? (
              // A caixa acompanha o formato da foto: ela aparece inteira, sem corte nem zoom.
              <BlobImage
                src={url}
                alt={photo.title.trim() || "Fotografia do casal"}
                className="block h-auto max-h-[60dvh] w-auto max-w-full"
              />
            ) : loading ? (
              <LoaderCircle className="size-8 animate-spin text-gold-400" aria-label="Carregando foto" />
            ) : (
              <p className="flex flex-col items-center gap-2 px-6 text-center text-sm text-sage">
                <ImageOff className="size-8" aria-hidden="true" />
                Esta foto não está disponível neste navegador.
              </p>
            )}
          </div>
          <div className="px-6 pt-5 pb-6 text-center">
            <p className="text-xs font-semibold tracking-[0.22em] text-gold-400 uppercase">
              Lembrança {index + 1} de {photos.length}
            </p>
            <h2 className="mt-2 font-serif text-3xl leading-tight font-semibold break-words text-cream">{title}</h2>
            {photo.message.trim() ? (
              <p className="mt-3 font-serif text-xl leading-relaxed break-words text-sage italic">
                “{photo.message.trim()}”
              </p>
            ) : null}
            {photos.length > 1 ? (
              <div className="mt-6 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate((index - 1 + photos.length) % photos.length)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-full px-4 text-sm font-semibold text-sage hover:bg-cream/5 hover:text-cream"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" /> Anterior
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate((index + 1) % photos.length)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-full px-4 text-sm font-semibold text-sage hover:bg-cream/5 hover:text-cream"
                >
                  Próxima <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
