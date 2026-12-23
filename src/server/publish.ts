import "server-only";
import { revalidateTag } from "next/cache";
import { parseDraft } from "@/features/memories/schemas/parse";
import { hasErrors, normalizeContent, validateByStep } from "@/features/memories/schemas/validation";
import type { Present } from "@/features/memories/types";
import { createId, isValidPresentId } from "@/features/memories/utils/ids";
import { db, toIso } from "./db";
import { ApiError } from "./http";
import { assertImagesOwned } from "./images";
import { ownerPresentsTag, presentTag } from "./presents";

/**
 * Publica o rascunho gravado no banco (nunca o que o navegador manda) como
 * presente. Valida com as mesmas regras do editor. Se o rascunho já foi
 * publicado, atualiza o mesmo presente, e o link continua o mesmo.
 */
export async function publishDraft(ownerId: string, draftId: unknown): Promise<{ present: Present; updated: boolean }> {
  if (typeof draftId !== "string" || !isValidPresentId(draftId)) throw new ApiError("invalid");
  const sql = db();
  const rows = await sql`select * from drafts where id = ${draftId} and owner_id = ${ownerId}`;
  const row = rows[0];
  if (!row) throw new ApiError("not-found", "Rascunho não encontrado. Recarregue o editor.");
  const draft = parseDraft({ ...(row.content as object), id: row.id });
  if (!draft) throw new ApiError("invalid", "Rascunho inválido.");

  const stepErrors = validateByStep(draft, new Date());
  const invalidStep = stepErrors.findIndex(hasErrors);
  if (invalidStep !== -1) throw new ApiError("invalid", "Ainda há informações pendentes no presente.", { step: invalidStep });

  const content = normalizeContent(draft);
  await assertImagesOwned(
    ownerId,
    content.photos.map((photo) => photo.imageId),
  );

  const previousId = typeof row.published_present_id === "string" ? row.published_present_id : null;
  const existing = previousId
    ? await sql`select id, created_at from presents where id = ${previousId} and owner_id = ${ownerId}`
    : [];
  const updated = existing.length > 0;
  const id = updated ? String(existing[0].id) : createId();

  await sql.transaction((tx) => [
    updated
      ? tx`update presents set
             creator_name = ${content.creatorName}, recipient_name = ${content.recipientName},
             relationship_date = ${content.relationshipDate}::date,
             letter_message = ${content.letter.message}, letter_signature = ${content.letter.signature},
             updated_at = now()
           where id = ${id} and owner_id = ${ownerId}`
      : tx`insert into presents (id, owner_id, creator_name, recipient_name, relationship_date, letter_message, letter_signature)
           values (${id}, ${ownerId}, ${content.creatorName}, ${content.recipientName},
                   ${content.relationshipDate}::date, ${content.letter.message}, ${content.letter.signature})`,
    tx`delete from present_photos where present_id = ${id}`,
    tx`delete from present_gifts where present_id = ${id}`,
    ...content.photos.map(
      (photo, position) => tx`
        insert into present_photos (present_id, id, image_id, title, message, position)
        values (${id}, ${photo.id}, ${photo.imageId}, ${photo.title}, ${photo.message}, ${position})`,
    ),
    ...content.gifts.map(
      (gift, position) => tx`
        insert into present_gifts (present_id, id, type, title, message, position)
        values (${id}, ${gift.id}, ${gift.type}, ${gift.title}, ${gift.message}, ${position})`,
    ),
    tx`update drafts set published_present_id = ${id} where id = ${draftId} and owner_id = ${ownerId}`,
  ]);

  // Quem já tem o link aberto vê a versão nova na próxima visita.
  revalidateTag(presentTag(id), { expire: 0 });
  revalidateTag(ownerPresentsTag(ownerId), { expire: 0 });

  const now = new Date().toISOString();
  return {
    updated,
    present: {
      ...content,
      id,
      schemaVersion: 1,
      createdAt: updated ? toIso(existing[0].created_at) : now,
      updatedAt: now,
    },
  };
}
