import "server-only";
import { LIMITS } from "@/features/memories/constants";
import { parseDraft } from "@/features/memories/schemas/parse";
import type { Draft, PresentContent } from "@/features/memories/types";
import { createId, isValidPresentId } from "@/features/memories/utils/ids";
import { db, toIso } from "./db";
import { ApiError } from "./http";
import { deleteUnreferencedImages } from "./images";
import { getOwnedPresentContent } from "./presents";

function contentOf(draft: PresentContent): PresentContent {
  return {
    creatorName: draft.creatorName,
    recipientName: draft.recipientName,
    relationshipDate: draft.relationshipDate,
    photos: draft.photos,
    gifts: draft.gifts,
    letter: draft.letter,
  };
}

function rowToDraft(row: Record<string, unknown>): Draft {
  const parsed = parseDraft({
    ...(row.content as object),
    id: row.id,
    revision: Number(row.revision),
    editorStep: Number(row.editor_step),
    publishedPresentId: row.published_present_id ?? null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  });
  if (!parsed) throw new ApiError("unknown", "Rascunho corrompido.");
  return parsed;
}

/**
 * Rascunho para o editor. Com `presentId`, devolve (ou cria a partir do
 * presente publicado) o rascunho de edição daquele presente; sem ele, o
 * rascunho mais recente da pessoa, ou null.
 */
export async function loadDraft(ownerId: string, presentId: string | null): Promise<Draft | null> {
  const sql = db();
  if (!presentId) {
    const rows = await sql`
      select * from drafts where owner_id = ${ownerId} order by updated_at desc limit 1`;
    return rows[0] ? rowToDraft(rows[0]) : null;
  }

  if (!isValidPresentId(presentId)) throw new ApiError("not-found");
  const existing = await sql`
    select * from drafts where owner_id = ${ownerId} and published_present_id = ${presentId}`;
  if (existing[0]) return rowToDraft(existing[0]);

  const content = await getOwnedPresentContent(ownerId, presentId);
  if (!content) throw new ApiError("not-found", "Presente não encontrado.");
  const rows = await sql`
    insert into drafts (id, owner_id, revision, editor_step, published_present_id, content)
    values (${createId()}, ${ownerId}, 1, 4, ${presentId}, ${JSON.stringify(content)}::jsonb)
    on conflict (owner_id, published_present_id) where published_present_id is not null do nothing
    returning *`;
  if (rows[0]) return rowToDraft(rows[0]);
  // Outra requisição criou ao mesmo tempo: devolvemos a dela.
  const again = await sql`
    select * from drafts where owner_id = ${ownerId} and published_present_id = ${presentId}`;
  return again[0] ? rowToDraft(again[0]) : null;
}

/**
 * Grava o rascunho se a revisão esperada ainda for a do banco (controle
 * otimista). Lança ApiError("conflict") quando outra aba ou aparelho gravou antes.
 */
export async function saveDraft(
  ownerId: string,
  id: string,
  input: unknown,
): Promise<{ revision: number; updatedAt: string }> {
  if (!isValidPresentId(id)) throw new ApiError("invalid", "Id de rascunho inválido.");
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const expected = typeof body.expectedRevision === "number" ? Math.trunc(body.expectedRevision) : -1;
  const draft = parseDraft({ ...(body.draft as object), id });
  if (!draft || expected < 0) throw new ApiError("invalid", "Rascunho inválido.");
  if (draft.photos.length > LIMITS.photosMax || draft.gifts.length > LIMITS.giftsMax) {
    throw new ApiError("invalid", "O rascunho passou do limite de fotos ou presentes.");
  }

  const sql = db();
  const content = JSON.stringify(contentOf(draft));
  const updated = await sql`
    update drafts
    set content = ${content}::jsonb, editor_step = ${draft.editorStep},
        revision = revision + 1, updated_at = now()
    where id = ${id} and owner_id = ${ownerId} and revision = ${expected}
    returning revision, updated_at`;
  if (updated[0]) return { revision: Number(updated[0].revision), updatedAt: toIso(updated[0].updated_at) };

  if (expected === 0) {
    const inserted = await sql`
      insert into drafts (id, owner_id, revision, editor_step, content)
      values (${id}, ${ownerId}, 1, ${draft.editorStep}, ${content}::jsonb)
      on conflict (id) do nothing
      returning revision, updated_at`;
    if (inserted[0]) return { revision: Number(inserted[0].revision), updatedAt: toIso(inserted[0].updated_at) };
  }
  throw new ApiError("conflict");
}

export async function deleteDraft(ownerId: string, id: string): Promise<void> {
  if (!isValidPresentId(id)) throw new ApiError("not-found");
  const rows = await db()`
    delete from drafts where id = ${id} and owner_id = ${ownerId} returning content`;
  const photos = (rows[0]?.content as PresentContent | undefined)?.photos ?? [];
  await deleteUnreferencedImages(
    ownerId,
    photos.map((photo) => photo.imageId),
  );
}
