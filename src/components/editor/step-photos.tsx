"use client";

import { ImageOff, ImagePlus, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { useMemo, useState, type DragEvent } from "react";
import { BlobImage } from "@/components/ui/blob-image";
import { TextArea, TextField } from "@/components/ui/field";
import { LIMITS } from "@/features/memories/constants";
import { useImageUrls } from "@/features/memories/hooks/use-image-urls";
import { fieldIds } from "@/features/memories/schemas/validation";
import { imageRepository } from "@/features/memories/services";
import type { Draft, FieldErrors, Photo } from "@/features/memories/types";
import { createId } from "@/features/memories/utils/ids";
import { moveItem, withPositions } from "@/features/memories/utils/draft";
import { ACCEPTED_IMAGE_TYPES, ImageProcessingError } from "@/lib/image/process-image";
import { storageErrorMessage } from "@/lib/storage/errors";
import { ItemControls } from "./item-controls";

interface StepPhotosProps {
  photos: readonly Photo[];
  errors: FieldErrors;
  update: (updater: (draft: Draft) => Draft) => void;
  onBusyChange: (busy: boolean) => void;
}

interface Progress {
  done: number;
  total: number;
}

function uploadErrorMessage(error: unknown): string {
  if (error instanceof ImageProcessingError) return error.message;
  return storageErrorMessage(error);
}

export function StepPhotos({ photos, errors, update, onBusyChange }: StepPhotosProps) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  const imageIds = useMemo(() => photos.map((photo) => photo.imageId), [photos]);
  const { urls, missing } = useImageUrls(imageIds, "thumb");
  const remaining = LIMITS.photosMax - photos.length;

  function patchPhoto(id: string, patch: Partial<Photo>) {
    update((draft) => ({
      ...draft,
      photos: draft.photos.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)),
    }));
  }

  async function addFiles(files: File[]) {
    if (progress || files.length === 0) return;
    const accepted = files.slice(0, Math.max(0, remaining));
    const messages: string[] = [];
    if (files.length > accepted.length) {
      messages.push(
        `O limite é de ${LIMITS.photosMax} fotografias. ${files.length - accepted.length} arquivo(s) não foram adicionados.`,
      );
    }

    setProgress({ done: 0, total: accepted.length });
    onBusyChange(true);
    // Processamos uma imagem por vez para não esgotar a memória de celulares.
    for (const [index, file] of accepted.entries()) {
      try {
        const imageId = await imageRepository.uploadImage(file);
        update((draft) => {
          if (draft.photos.length >= LIMITS.photosMax) return draft;
          const photo: Photo = { id: createId(10), imageId, title: "", message: "", position: draft.photos.length };
          return { ...draft, photos: [...draft.photos, photo] };
        });
      } catch (error) {
        messages.push(uploadErrorMessage(error));
      }
      setProgress({ done: index + 1, total: accepted.length });
    }
    setProgress(null);
    onBusyChange(false);
    setUploadErrors(messages);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <div className="space-y-6">
      <label
        htmlFor={fieldIds.photos}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-8 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-400 ${
          dragging
            ? "border-gold-400 bg-gold-500/10"
            : errors[fieldIds.photos]
              ? "border-berry-400/70 bg-berry-500/5"
              : "border-sage/25 bg-night/40 hover:border-gold-500/60 hover:bg-pine-900/50"
        } ${remaining <= 0 || progress ? "pointer-events-none opacity-60" : ""}`}
      >
        <span className="grid size-14 place-items-center rounded-full bg-pine-800 text-gold-400">
          {progress ? (
            <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-6" aria-hidden="true" />
          )}
        </span>
        <span className="font-semibold text-cream">
          {progress
            ? `Preparando foto ${Math.min(progress.done + 1, progress.total)} de ${progress.total}…`
            : remaining <= 0
              ? "Limite de fotos atingido"
              : "Escolher fotos do aparelho"}
        </span>
        <span className="text-xs text-sage">
          JPEG, PNG ou WebP · até {Math.round(LIMITS.uploadMaxBytes / 1024 / 1024)} MB cada · as fotos são otimizadas
          automaticamente
        </span>
        <input
          id={fieldIds.photos}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          multiple
          disabled={remaining <= 0 || progress !== null}
          aria-invalid={errors[fieldIds.photos] ? true : undefined}
          aria-describedby={errors[fieldIds.photos] ? `${fieldIds.photos}-error` : undefined}
          className="sr-only"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            // Limpa o input para permitir escolher o mesmo arquivo de novo.
            event.target.value = "";
            void addFiles(files);
          }}
        />
      </label>

      <div className="flex items-center justify-between text-sm" aria-live="polite">
        <span className="text-sage">
          <strong className="text-cream">{photos.length}</strong> de {LIMITS.photosMax} fotografias
        </span>
        {photos.length > 6 ? <span className="text-xs text-gold-400">Plano Completo</span> : null}
      </div>

      {errors[fieldIds.photos] ? (
        <p id={`${fieldIds.photos}-error`} role="alert" className="text-sm text-berry-400">
          {errors[fieldIds.photos]}
        </p>
      ) : null}

      {uploadErrors.length > 0 ? (
        <div role="alert" className="relative rounded-2xl border border-berry-400/40 bg-berry-500/10 p-4 pr-12 text-sm">
          <p className="flex items-center gap-2 font-semibold text-cream">
            <TriangleAlert className="size-4 text-berry-400" aria-hidden="true" /> Algumas fotos não foram adicionadas
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sage">
            {uploadErrors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setUploadErrors([])}
            className="absolute top-2 right-2 grid size-10 place-items-center rounded-full text-sage hover:bg-cream/5"
            aria-label="Dispensar avisos"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {photos.length === 0 ? (
        <p className="rounded-2xl border border-sage/10 bg-night/30 p-5 text-center text-sm text-sage">
          Nenhuma foto ainda. Cada foto vira uma bola na árvore. Comece pelas lembranças mais especiais.
        </p>
      ) : (
        <ol className="space-y-4">
          {photos.map((photo, index) => {
            const url = urls.get(photo.imageId);
            const label = `foto ${index + 1}`;
            return (
              <li key={photo.id} className="card-surface rounded-3xl p-4">
                <div className="flex items-center gap-4">
                  <div className="relative size-18 shrink-0 overflow-hidden rounded-full bg-pine-800 ring-2 ring-gold-500/70">
                    {url ? (
                      <BlobImage src={url} alt={`Miniatura da ${label}`} className="size-full object-cover" />
                    ) : missing.has(photo.imageId) ? (
                      <span className="grid size-full place-items-center text-sage" title="Imagem indisponível">
                        <ImageOff className="size-5" aria-label="Imagem indisponível" />
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold tracking-[0.2em] text-gold-400 uppercase">Foto {index + 1}</p>
                    <p className="truncate font-serif text-lg text-cream">
                      {photo.title.trim() || <span className="text-sage/60 italic">Sem título</span>}
                    </p>
                  </div>
                  <ItemControls
                    index={index}
                    total={photos.length}
                    itemLabel={label}
                    onMove={(to) => update((draft) => ({ ...draft, photos: moveItem(draft.photos, index, to) }))}
                    onRemove={() =>
                      update((draft) => ({
                        ...draft,
                        photos: withPositions(draft.photos.filter((item) => item.id !== photo.id)),
                      }))
                    }
                  />
                </div>
                {missing.has(photo.imageId) ? (
                  <p className="mt-3 text-xs text-berry-400">
                    O arquivo desta foto não foi encontrado neste navegador. Remova-a e adicione novamente.
                  </p>
                ) : null}
                <div className="mt-4 grid gap-4">
                  <TextField
                    id={fieldIds.photoTitle(photo.id)}
                    label="Título"
                    optional
                    value={photo.title}
                    onChange={(title) => patchPhoto(photo.id, { title })}
                    error={errors[fieldIds.photoTitle(photo.id)]}
                    placeholder="Nosso primeiro encontro"
                    maxLength={LIMITS.photoTitleMax}
                    showCounter
                  />
                  <TextArea
                    id={fieldIds.photoMessage(photo.id)}
                    label="Frase"
                    optional
                    rows={2}
                    value={photo.message}
                    onChange={(message) => patchPhoto(photo.id, { message })}
                    error={errors[fieldIds.photoMessage(photo.id)]}
                    placeholder="Foi naquele dia que tudo começou."
                    maxLength={LIMITS.photoMessageMax}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
