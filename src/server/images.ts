import "server-only";
import { del } from "@vercel/blob";
import { after } from "next/server";
import type { ImageInfo } from "@/features/memories/types";
import { isImagePathFor } from "@/features/memories/utils/image-paths";
import { ApiError } from "./http";
import { db } from "./db";
import { OWNER_LIMITS } from "./limits";

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** A miniatura tem no máximo 480 px: 1 MB já é folgado. */
export const THUMB_MAX_BYTES = 1024 * 1024;
/** Máximo de ids por requisição, na consulta e na exclusão. */
export const MAX_IMAGE_IDS = 50;
export const IMAGE_CONTENT_TYPES = ["image/webp", "image/jpeg"];

const IMAGE_ID = /^[a-zA-Z0-9]{16}$/;
const IMAGE_CONFLICT = "Esta imagem já foi registrada.";

/**
 * Id do store, em minúsculas como aparece no domínio. Sai do token
 * (vercel_blob_rw_<storeId>_<segredo>) ou de BLOB_STORE_ID ("store_<id>" ou "<id>"),
 * os mesmos formatos que o @vercel/blob aceita.
 */
function blobStoreId(): string {
  const id =
    process.env.BLOB_READ_WRITE_TOKEN?.trim().split("_")[3] ||
    process.env.BLOB_STORE_ID?.trim().replace(/^store_/, "");
  // Sem o id não dá para saber se a URL é nossa: melhor falhar do que aceitar qualquer store.
  if (!id) throw new Error("BLOB_READ_WRITE_TOKEN ou BLOB_STORE_ID não está definida.");
  return id.toLowerCase();
}

/**
 * Aceita só a URL pública do nosso store cujo caminho leva o próprio id e a
 * variante certa. Sem esse vínculo, alguém poderia registrar com um id novo a
 * foto de outra pessoa (a URL é pública) e depois apagá-la do Blob.
 */
function assertOwnBlobUrl(value: unknown, id: string, variant: "full" | "thumb"): string {
  if (typeof value !== "string") throw new ApiError("invalid", "URL de imagem inválida.");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError("invalid", "URL de imagem inválida.");
  }
  const canonical = `https://${blobStoreId()}.public.blob.vercel-storage.com${url.pathname}`;
  // Comparar a URL inteira também recusa porta, usuário, query e hash.
  if (url.href !== canonical || !isImagePathFor(url.pathname, id, variant)) {
    throw new ApiError("invalid", "A imagem não pertence a este site.");
  }
  return canonical;
}

function dimension(value: unknown): number {
  const n = typeof value === "number" ? Math.trunc(value) : NaN;
  if (!Number.isFinite(n) || n < 1 || n > 20000) throw new ApiError("invalid", "Dimensões inválidas.");
  return n;
}

export async function registerImage(ownerId: string, input: unknown): Promise<ImageInfo> {
  if (typeof input !== "object" || input === null) throw new ApiError("invalid");
  const body = input as Record<string, unknown>;
  const id = typeof body.id === "string" && IMAGE_ID.test(body.id) ? body.id : null;
  if (!id) throw new ApiError("invalid", "Id de imagem inválido.");
  const image: ImageInfo = {
    id,
    fullUrl: assertOwnBlobUrl(body.fullUrl, id, "full"),
    thumbUrl: assertOwnBlobUrl(body.thumbUrl, id, "thumb"),
    width: dimension(body.width),
    height: dimension(body.height),
  };
  const existing = await findSameRegistration(ownerId, image);
  if (existing) return existing;

  await assertCanUploadImages(ownerId);
  const rows = await db()`
    insert into images (id, owner_id, full_url, thumb_url, width, height)
    values (${image.id}, ${ownerId}, ${image.fullUrl}, ${image.thumbUrl}, ${image.width}, ${image.height})
    on conflict (id) do nothing
    returning id`;
  if (rows.length > 0) return image;
  // Duas tentativas ao mesmo tempo: a outra gravou primeiro.
  const concurrent = await findSameRegistration(ownerId, image);
  if (!concurrent) throw new ApiError("conflict", IMAGE_CONFLICT);
  return concurrent;
}

/**
 * Registro anterior idêntico (mesma pessoa e mesmas URLs), que torna segura a
 * repetição do pedido depois de uma queda de rede. Id já usado de outra forma é conflito.
 */
async function findSameRegistration(ownerId: string, image: ImageInfo): Promise<ImageInfo | null> {
  const rows = await db()`
    select id, owner_id, full_url, thumb_url, width, height from images where id = ${image.id}`;
  const row = rows[0];
  if (!row) return null;
  if (row.owner_id !== ownerId || row.full_url !== image.fullUrl || row.thumb_url !== image.thumbUrl) {
    throw new ApiError("conflict", IMAGE_CONFLICT);
  }
  return toImageInfo(row);
}

/** Recusa novas imagens de quem já chegou ao teto. */
export async function assertCanUploadImages(ownerId: string): Promise<void> {
  const rows = await db()`select count(*)::int as total from images where owner_id = ${ownerId}`;
  if (Number(rows[0]?.total) >= OWNER_LIMITS.images) {
    throw new ApiError(
      "invalid",
      `Você chegou ao limite de ${OWNER_LIMITS.images} fotos guardadas. Remova fotos que não usa mais e tente de novo.`,
    );
  }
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
  const valid = [...new Set(ids)].filter((id) => IMAGE_ID.test(id)).slice(0, MAX_IMAGE_IDS);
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
 * por nenhum rascunho dela (rascunhos alheios não contam: senão qualquer um
 * travaria a exclusão citando o id). Imagens ainda referenciadas são mantidas em silêncio.
 */
export async function deleteUnreferencedImages(ownerId: string, ids: readonly string[]): Promise<number> {
  const unique = [...new Set(ids)].filter((id) => IMAGE_ID.test(id));
  if (unique.length === 0) return 0;
  const rows = await db()`
    delete from images i
    where i.owner_id = ${ownerId}
      and i.id = any(${unique})
      and not exists (select 1 from present_photos p where p.image_id = i.id)
      and not exists (
        select 1 from drafts d
        where d.owner_id = ${ownerId}
          and d.content -> 'photos' @> jsonb_build_array(jsonb_build_object('imageId', i.id))
      )
    returning full_url, thumb_url`;
  const urls = rows.flatMap((row) => [String(row.full_url), String(row.thumb_url)]);
  if (urls.length > 0) await del(urls).catch((error: unknown) => console.error("blob del", error));
  return rows.length;
}

/**
 * Apaga, depois da resposta, as fotos que ninguém mais usa. É faxina: uma falha
 * aqui não pode virar erro para quem acabou de gravar, excluir ou publicar.
 */
export function cleanUpImages(ownerId: string, imageIds: readonly string[]): void {
  if (imageIds.length === 0) return;
  after(async () => {
    try {
      await deleteUnreferencedImages(ownerId, imageIds);
    } catch (error) {
      console.error("limpeza de fotos", error);
    }
  });
}
