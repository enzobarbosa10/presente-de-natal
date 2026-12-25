import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { GIFT_TYPES, type Gift, type Present, type PresentContent, type PresentSummary, type PresentWithImages } from "@/features/memories/types";
import { isValidPresentId } from "@/features/memories/utils/ids";
import { db, toIso } from "./db";
import { ApiError } from "./http";
import { getImages } from "./images";

export const presentTag = (id: string) => `present:${id}`;
export const ownerPresentsTag = (ownerId: string) => `presents:${ownerId}`;

type Row = Record<string, unknown>;

async function readPresent(where: { id: string; ownerId?: string }): Promise<Present | null> {
  const sql = db();
  const [presentRows, photoRows, giftRows] = await sql.transaction(
    (tx) => [
      where.ownerId
        ? tx`select *, to_char(relationship_date, 'YYYY-MM-DD') as rel_date from presents
             where id = ${where.id} and owner_id = ${where.ownerId} and status = 'published'`
        : tx`select *, to_char(relationship_date, 'YYYY-MM-DD') as rel_date from presents
             where id = ${where.id} and status = 'published'`,
      tx`select * from present_photos where present_id = ${where.id} order by position`,
      tx`select * from present_gifts where present_id = ${where.id} order by position`,
    ],
    { readOnly: true },
  );
  const row = presentRows[0] as Row | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    schemaVersion: 1,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    creatorName: String(row.creator_name),
    recipientName: String(row.recipient_name),
    relationshipDate: String(row.rel_date),
    letter: { message: String(row.letter_message), signature: String(row.letter_signature) },
    photos: (photoRows as Row[]).map((photo) => ({
      id: String(photo.id),
      imageId: String(photo.image_id),
      title: String(photo.title),
      message: String(photo.message),
      position: Number(photo.position),
    })),
    gifts: (giftRows as Row[]).map((gift) => ({
      id: String(gift.id),
      type: (GIFT_TYPES as readonly string[]).includes(String(gift.type)) ? (gift.type as Gift["type"]) : "bilhete",
      title: String(gift.title),
      message: String(gift.message),
      position: Number(gift.position),
    })),
  };
}

/**
 * Presente público com as URLs das fotos. Fica em cache no servidor e é
 * invalidado pela tag quando a pessoa publica uma nova versão.
 */
export async function getPublicPresent(id: string): Promise<PresentWithImages | null> {
  "use cache";
  cacheTag(presentTag(id));
  cacheLife("days");
  if (!isValidPresentId(id)) return null;
  const present = await readPresent({ id });
  if (!present) return null;
  const images = await getImages(present.photos.map((photo) => photo.imageId));
  return { present, images };
}

/** Conteúdo de um presente da própria pessoa (para criar o rascunho de edição). Removidos não contam. */
export async function getOwnedPresentContent(ownerId: string, id: string): Promise<PresentContent | null> {
  const present = await readPresent({ id, ownerId });
  if (!present) return null;
  const { creatorName, recipientName, relationshipDate, photos, gifts, letter } = present;
  return { creatorName, recipientName, relationshipDate, photos, gifts, letter };
}

export async function listOwnerPresents(ownerId: string): Promise<PresentSummary[]> {
  const rows = await db()`
    select p.id, p.recipient_name, p.creator_name, p.created_at, p.updated_at,
           (select count(*)::int from present_photos ph where ph.present_id = p.id) as photo_count,
           (select i.thumb_url from present_photos ph join images i on i.id = ph.image_id
             where ph.present_id = p.id order by ph.position limit 1) as cover
    from presents p
    where p.owner_id = ${ownerId} and p.status = 'published'
    order by p.updated_at desc`;
  return rows.map((row) => ({
    id: String(row.id),
    recipientName: String(row.recipient_name),
    creatorName: String(row.creator_name),
    photoCount: Number(row.photo_count),
    coverThumbUrl: row.cover ? String(row.cover) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  }));
}

/**
 * Remove o presente: o link deixa de abrir e ele não pode mais ser editado nem
 * publicado de novo. As linhas e as fotos continuam no banco.
 */
export async function removePresent(ownerId: string, id: string): Promise<void> {
  if (!isValidPresentId(id)) throw new ApiError("not-found", "Presente não encontrado.");
  const rows = await db()`
    update presents set status = 'removed', updated_at = now()
    where id = ${id} and owner_id = ${ownerId} and status = 'published'
    returning id`;
  if (rows.length === 0) throw new ApiError("not-found", "Presente não encontrado.");
  revalidateTag(presentTag(id), { expire: 0 });
  revalidateTag(ownerPresentsTag(ownerId), { expire: 0 });
}
