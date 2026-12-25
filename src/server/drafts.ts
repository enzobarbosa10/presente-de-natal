import "server-only";
import { LIMITS } from "@/features/memories/constants";
import { parseDraft } from "@/features/memories/schemas/parse";
import type { Draft, PresentContent } from "@/features/memories/types";
import { createId, isValidPresentId } from "@/features/memories/utils/ids";
import { db, toIso } from "./db";
import { ApiError } from "./http";
import { cleanUpImages } from "./images";
import { OWNER_LIMITS } from "./limits";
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

export interface DraftSummary {
  id: string;
  recipientName: string;
  photoCount: number;
  updatedAt: string;
}

/**
 * Rascunho para o editor. Com `presentId`, devolve (ou cria a partir do
 * presente publicado) o rascunho de edição daquele presente; com `draftId`,
 * aquele rascunho; sem opções, o não publicado mais recente, ou null.
 * Rascunho de presente removido não abre por nenhum dos caminhos.
 */
export async function loadDraft(
  ownerId: string,
  { presentId, draftId }: { presentId?: string | null; draftId?: string | null } = {},
): Promise<Draft | null> {
  if (presentId) return loadPresentDraft(ownerId, presentId);

  const sql = db();
  if (draftId) {
    if (!isValidPresentId(draftId)) throw new ApiError("not-found", "Rascunho não encontrado.");
    const rows = await sql`
      select d.* from drafts d
      left join presents p on p.id = d.published_present_id
      where d.id = ${draftId} and d.owner_id = ${ownerId} and p.status is distinct from 'removed'`;
    if (!rows[0]) throw new ApiError("not-found", "Rascunho não encontrado.");
    return rowToDraft(rows[0]);
  }

  const rows = await sql`
    select * from drafts where owner_id = ${ownerId} and published_present_id is null
    order by updated_at desc limit 1`;
  return rows[0] ? rowToDraft(rows[0]) : null;
}

async function loadPresentDraft(ownerId: string, presentId: string): Promise<Draft | null> {
  if (!isValidPresentId(presentId)) throw new ApiError("not-found", "Presente não encontrado.");
  const sql = db();
  // Uma linha por presente ativo da pessoa; as colunas do rascunho vêm nulas se ele não existe.
  const existing = await sql`
    select d.* from presents p
    left join drafts d on d.published_present_id = p.id and d.owner_id = p.owner_id
    where p.id = ${presentId} and p.owner_id = ${ownerId} and p.status = 'published'`;
  if (!existing[0]) throw new ApiError("not-found", "Presente não encontrado.");
  if (existing[0].id) return rowToDraft(existing[0]);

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

/** Rascunhos ainda não publicados, do mais recente ao mais antigo. */
export async function listOwnerDrafts(ownerId: string): Promise<DraftSummary[]> {
  const rows = await db()`
    select id, updated_at, content ->> 'recipientName' as recipient_name,
           case when jsonb_typeof(content -> 'photos') = 'array'
                then jsonb_array_length(content -> 'photos') else 0 end as photo_count
    from drafts
    where owner_id = ${ownerId} and published_present_id is null
    order by updated_at desc`;
  return rows.map((row) => ({
    id: String(row.id),
    recipientName: String(row.recipient_name ?? ""),
    photoCount: Number(row.photo_count),
    updatedAt: toIso(row.updated_at),
  }));
}

function imageIdsOf(content: unknown): string[] {
  return (parseDraft({ ...(content as object), id: "" })?.photos ?? []).map((photo) => photo.imageId);
}

function toSaved(row: Record<string, unknown>): { revision: number; updatedAt: string } {
  return { revision: Number(row.revision), updatedAt: toIso(row.updated_at) };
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
  // Sem isto, um corpo sem rascunho viraria um rascunho em branco e apagaria o gravado.
  if (typeof body.draft !== "object" || body.draft === null || Array.isArray(body.draft)) {
    throw new ApiError("invalid", "Rascunho inválido.");
  }
  const draft = parseDraft({ ...body.draft, id });
  if (!draft || expected < 0) throw new ApiError("invalid", "Rascunho inválido.");
  if (draft.photos.length > LIMITS.photosMax || draft.gifts.length > LIMITS.giftsMax) {
    throw new ApiError("invalid", "O rascunho passou do limite de fotos ou presentes.");
  }

  const sql = db();
  const content = JSON.stringify(contentOf(draft));

  /**
   * Reenvio de uma gravação cuja resposta se perdeu na rede: o banco já está
   * adiante, com exatamente o que foi enviado, então nada é sobrescrito. Uma
   * revisão esperada maior que a do banco não é reenvio, e continua conflito.
   * Devolve null se o rascunho não existe para esta pessoa.
   */
  const findResent = async () => {
    const rows = await sql`
      select revision, updated_at,
             (content = ${content}::jsonb and editor_step = ${draft.editorStep}::int) as same
      from drafts where id = ${id} and owner_id = ${ownerId}`;
    const row = rows[0];
    if (!row) return null;
    if (row.same === true && Number(row.revision) > expected) return toSaved(row);
    throw new ApiError("conflict");
  };

  // Revisão 0 é rascunho nunca gravado (no banco elas começam em 1).
  if (expected > 0) {
    // `previous` trava a linha: o conteúdo lido é exatamente o que o update substitui.
    const updated = await sql`
      with previous as (
        select id, content from drafts
        where id = ${id} and owner_id = ${ownerId} and revision = ${expected}::int
        for update
      )
      update drafts d
      set content = ${content}::jsonb, editor_step = ${draft.editorStep}::int,
          revision = d.revision + 1, updated_at = now()
      from previous
      where d.id = previous.id
      returning d.revision, d.updated_at, previous.content as previous_content`;
    if (updated[0]) {
      const kept = new Set(draft.photos.map((photo) => photo.imageId));
      cleanUpImages(
        ownerId,
        imageIdsOf(updated[0].previous_content).filter((imageId) => !kept.has(imageId)),
      );
      return toSaved(updated[0]);
    }
  }

  const resent = await findResent();
  if (resent) return resent;
  if (expected > 0) throw new ApiError("conflict");

  const [{ total }] = await sql`
    select count(*)::int as total from drafts
    where owner_id = ${ownerId} and published_present_id is null`;
  if (Number(total) >= OWNER_LIMITS.drafts) {
    throw new ApiError(
      "invalid",
      `Você já tem ${OWNER_LIMITS.drafts} rascunhos. Publique ou exclua algum para começar outro.`,
    );
  }
  const inserted = await sql`
    insert into drafts (id, owner_id, revision, editor_step, content)
    values (${id}, ${ownerId}, 1, ${draft.editorStep}, ${content}::jsonb)
    on conflict (id) do nothing
    returning revision, updated_at`;
  if (inserted[0]) return toSaved(inserted[0]);
  // O id surgiu entre a consulta e o insert: pode ser o mesmo envio em dobro.
  const duplicated = await findResent();
  if (duplicated) return duplicated;
  throw new ApiError("conflict");
}

export async function deleteDraft(ownerId: string, id: string): Promise<void> {
  if (!isValidPresentId(id)) throw new ApiError("not-found");
  const rows = await db()`
    delete from drafts where id = ${id} and owner_id = ${ownerId} returning content`;
  if (rows[0]) cleanUpImages(ownerId, imageIdsOf(rows[0].content));
}
