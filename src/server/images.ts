import "server-only";
import { del } from "@vercel/blob";
import type { ImageInfo } from "@/features/memories/types";
import { ApiError } from "./http";
import { db } from "./db";

/** Prefixo dos arquivos no Blob. Os nomes recebem sufixo aleatório no upload. */
export const IMAGE_PATH_PREFIX = "images/";
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_CONTENT_TYPES = ["image/webp", "image/jpeg"];

/** Id do store, extraído do token (vercel_blob_rw_<storeId>_<segredo>). */
function blobStoreId(): string | null {
  const token = process.env.BLOB_READ_WRITE_TOKEN ?? "";
  return token.split("_")[3]?.toLowerCase() || null;
}

/** Aceita só URLs públicas do nosso store, dentro da pasta de imagens. */
function assertOwnBlobUrl(value: unknown): string {
  if (typeof value !== "string") throw new ApiError("invalid", "URL de imagem inválida.");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError("invalid", "URL de imagem inválida.");
  }
  const storeId = blobStoreId();
  const hostOk =
    url.protocol === "https:" &&
    url.hostname.endsWith(".public.blob.vercel-storage.com") &&
    (!storeId || url.hostname.startsWith(`${storeId}.`));
  if (!hostOk || !url.pathname.startsWith(`/${IMAGE_PATH_PREFIX}`)) {
    throw new ApiError("invalid", "A imagem não pertence a este site.");
  }
  return url.toString();
}

function dimension(value: unknown): number {
  const n = typeof value === "number" ? Math.trunc(value) : NaN;
  if (!Number.isFinite(n) || n < 1 || n > 20000) throw new ApiError("invalid", "Dimensões inválidas.");
  return n;
}

export async function registerImage(ownerId: string, input: unknown): Promise<ImageInfo> {
  if (typeof input !== "object" || input === null) throw new ApiError("invalid");
  const body = input as Record<string, unknown>;
  const id = typeof body.id === "string" && /^[a-zA-Z0-9]{16}$/.test(body.id) ? body.id : null;
  if (!id) throw new ApiError("invalid", "Id de imagem inválido.");
  const image: ImageInfo = {
    id,
    fullUrl: assertOwnBlobUrl(body.fullUrl),
    thumbUrl: assertOwnBlobUrl(body.thumbUrl),
    width: dimension(body.width),
    height: dimension(body.height),
  };
  const rows = await db()`
    insert into images (id, owner_id, full_url, thumb_url, width, height)
    values (${image.id}, ${ownerId}, ${image.fullUrl}, ${image.thumbUrl}, ${image.width}, ${image.height})
    on conflict (id) do nothing
    returning id`;
  if (rows.length === 0) throw new ApiError("conflict", "Esta imagem já foi registrada.");
  return image;
}

function toImageInfo(row: Record<string, unknown>): ImageInfo {
  return {
    id: String(row.id),
    fullUrl: String(row.full_url),
    thumbUrl: String(row.thumb_url),
    width: Number(row.width),
    height: Number(row.height),
  };
}

/** URLs das imagens pedidas (ids desconhecidos são ignorados). */
export async function getImages(ids: readonly string[]): Promise<Record<string, ImageInfo>> {
  const valid = [...new Set(ids)].filter((id) => /^[a-zA-Z0-9]{16}$/.test(id)).slice(0, 50);
  if (valid.length === 0) return {};
  const rows = await db()`
    select id, full_url, thumb_url, width, height from images where id = any(${valid})`;
  return Object.fromEntries(rows.map((row) => [String(row.id), toImageInfo(row)]));
}

/** Garante que todas as imagens existem e são da pessoa logada. */
export async function assertImagesOwned(ownerId: string, ids: readonly string[]): Promise<void> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return;
  const rows = await db()`
    select count(*)::int as total from images where owner_id = ${ownerId} and id = any(${unique})`;
  if (Number(rows[0]?.total) !== unique.length) {
    throw new ApiError("invalid", "Alguma foto não foi encontrada. Remova-a e envie de novo.");
  }
}

/**
 * Remove imagens da pessoa que não são usadas por nenhum presente publicado nem
 * por nenhum rascunho. Imagens ainda referenciadas são mantidas em silêncio.
 */
export async function deleteUnreferencedImages(ownerId: string, ids: readonly string[]): Promise<number> {
  const unique = [...new Set(ids)].filter((id) => /^[a-zA-Z0-9]{16}$/.test(id));
  if (unique.length === 0) return 0;
  const rows = await db()`
    delete from images i
    where i.owner_id = ${ownerId}
      and i.id = any(${unique})
      and not exists (select 1 from present_photos p where p.image_id = i.id)
      and not exists (
        select 1 from drafts d
        where d.content -> 'photos' @> jsonb_build_array(jsonb_build_object('imageId', i.id))
      )
    returning full_url, thumb_url`;
  const urls = rows.flatMap((row) => [String(row.full_url), String(row.thumb_url)]);
  if (urls.length > 0) await del(urls).catch((error: unknown) => console.error("blob del", error));
  return rows.length;
}
