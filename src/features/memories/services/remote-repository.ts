import { upload } from "@vercel/blob/client";
import { LIMITS } from "../constants";
import { parseDraft } from "../schemas/parse";
import type { ImageInfo, Present } from "../types";
import { createId } from "../utils/ids";
import { cachedImage, primeImages } from "./image-cache";
import type { ImageRepository, MemoriesRepository } from "./repository";
import { apiFetch } from "@/lib/api/client";
import { ImageProcessingError, processImage, validateImageFile } from "@/lib/image/process-image";
import { StorageError } from "@/lib/storage/errors";

export const remoteMemoriesRepository: MemoriesRepository = {
  async loadDraft(presentId) {
    const query = presentId ? `?presente=${encodeURIComponent(presentId)}` : "";
    const { draft } = await apiFetch<{ draft: unknown }>(`/api/drafts${query}`);
    return draft ? parseDraft(draft) : null;
  },

  saveDraft(draft, options) {
    return apiFetch(`/api/drafts/${draft.id}`, {
      method: "PUT",
      body: { draft, expectedRevision: draft.revision },
      keepalive: options?.keepalive,
    });
  },

  async deleteDraft(id) {
    await apiFetch(`/api/drafts/${id}`, { method: "DELETE" });
  },

  publishDraft(draftId) {
    return apiFetch<{ present: Present; updated: boolean }>("/api/presents/publish", {
      method: "POST",
      body: { draftId },
    });
  },
};

function extensionOf(blob: Blob): string {
  return blob.type === "image/webp" ? "webp" : "jpg";
}

export const remoteImageRepository: ImageRepository = {
  async uploadImage(file) {
    const invalid = validateImageFile(file, LIMITS.uploadMaxBytes);
    if (invalid) throw new ImageProcessingError(invalid);
    const processed = await processImage(file);
    const id = createId(16);
    const send = (blob: Blob, variant: "full" | "thumb") =>
      upload(`images/${id}-${variant}.${extensionOf(blob)}`, blob, {
        access: "public",
        handleUploadUrl: "/api/images/upload",
        contentType: blob.type,
      }).catch((error: unknown) => {
        throw new StorageError(navigator.onLine ? "unknown" : "network", {
          cause: error,
          message: "Não foi possível enviar a foto. Tente de novo.",
        });
      });
    const [full, thumb] = await Promise.all([send(processed.full, "full"), send(processed.thumb, "thumb")]);
    const image = await apiFetch<ImageInfo>("/api/images", {
      method: "POST",
      body: { id, fullUrl: full.url, thumbUrl: thumb.url, width: processed.width, height: processed.height },
    });
    primeImages([image]);
    return image.id;
  },

  async resolveImages(imageIds) {
    const result = new Map<string, ImageInfo>();
    const missing: string[] = [];
    for (const id of new Set(imageIds)) {
      const hit = cachedImage(id);
      if (hit) result.set(id, hit);
      else missing.push(id);
    }
    for (let start = 0; start < missing.length; start += 50) {
      const batch = missing.slice(start, start + 50);
      const { images } = await apiFetch<{ images: Record<string, ImageInfo> }>(
        `/api/images?ids=${batch.map(encodeURIComponent).join(",")}`,
      );
      primeImages(Object.values(images));
      for (const image of Object.values(images)) result.set(image.id, image);
    }
    return result;
  },

  async deleteImages(imageIds) {
    if (imageIds.length === 0) return;
    await apiFetch("/api/images/delete", { method: "POST", body: { ids: imageIds } });
  },
};
