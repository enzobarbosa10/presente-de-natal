import "server-only";
import { revalidateTag } from "next/cache";
import { parseDraft } from "@/features/memories/schemas/parse";
import { hasErrors, normalizeContent, validateByStep } from "@/features/memories/schemas/validation";
import type { Present } from "@/features/memories/types";
import { createId, isValidPresentId } from "@/features/memories/utils/ids";
import { db, toIso } from "./db";
import { ApiError } from "./http";
import { assertImagesOwned, cleanUpImages } from "./images";
import { OWNER_LIMITS } from "./limits";
import { ownerPresentsTag, presentTag } from "./presents";

function assertUniqueIds(items: readonly { id: string }[], message: string): void {
  if (new Set(items.map((item) => item.id)).size !== items.length) throw new ApiError("invalid", message);
}

/**
 * Publica o rascunho gravado no banco (nunca o que o navegador manda) como
 * presente. Valida com as mesmas regras do editor. Se o rascunho já foi
 * publicado, atualiza o mesmo presente, e o link continua o mesmo.
 *
 * `expectedRevision` é a revisão que a pessoa está vendo no editor. É opcional
 * porque abas abertas antes dessa mudança não a enviam.
 */
export async function publishDraft(
  ownerId: string,
  draftId: unknown,
  expectedRevision?: unknown,
): Promise<{ present: Present; updated: boolean }> {
  if (typeof draftId !== "string" || !isValidPresentId(draftId)) throw new ApiError("invalid");
  if (expectedRevision !== undefined && !(Number.isInteger(expectedRevision) && Number(expectedRevision) >= 0)) {
    throw new ApiError("invalid", "Revisão inválida.");
  }
  const sql = db();
  const rows = await sql`select * from drafts where id = ${draftId} and owner_id = ${ownerId}`;
  const row = rows[0];
  if (!row) throw new ApiError("not-found", "Rascunho não encontrado. Recarregue o editor.");
  if (expectedRevision !== undefined && Number(row.revision) !== expectedRevision) throw new ApiError("conflict");
  const draft = parseDraft({ ...(row.content as object), id: row.id });
  if (!draft) throw new ApiError("invalid", "Rascunho inválido.");

  const stepErrors = validateByStep(draft, new Date());
  const invalidStep = stepErrors.findIndex(hasErrors);
  if (invalidStep !== -1) throw new ApiError("invalid", "Ainda há informações pendentes no presente.", { step: invalidStep });

  const content = normalizeContent(draft);
  assertUniqueIds(content.photos, "Há uma foto repetida no presente. Remova-a e adicione de novo.");
  assertUniqueIds(content.gifts, "Há um presente repetido na lista. Remova-o e adicione de novo.");
  await assertImagesOwned(
    ownerId,
    content.photos.map((photo) => photo.imageId),
  );

  // Tudo o que decide entre criar e atualizar roda no banco, numa transação só.
  // O `for update` faz publicações simultâneas do mesmo rascunho esperarem a vez.
  // Em READ COMMITTED cada comando enxerga o que já foi confirmado antes dele:
  // quem esperou encontra o presente criado pela outra e só o atualiza.
  // Se uma condição falha, todos os comandos seguintes afetam zero linhas.
  const newId = createId();
  const revision = Number(row.revision);
  const results = await sql.transaction(
    (tx) => {
      const target = tx`
        select p.id from drafts d join presents p on p.id = d.published_present_id
        where d.id = ${draftId} and d.owner_id = ${ownerId} and d.revision = ${revision}
          and p.owner_id = ${ownerId} and p.status = 'published'`;
      return [
        tx`select id from drafts
           where id = ${draftId} and owner_id = ${ownerId} and revision = ${revision}
           for update`,
        tx`insert into presents (id, owner_id, creator_name, recipient_name, relationship_date, letter_message, letter_signature)
           select ${newId}::text, d.owner_id, ${content.creatorName}::text, ${content.recipientName}::text,
                  ${content.relationshipDate}::date, ${content.letter.message}::text, ${content.letter.signature}::text
           from drafts d
           where d.id = ${draftId} and d.owner_id = ${ownerId} and d.revision = ${revision}
             and d.published_present_id is null
             and (select count(*) from presents where owner_id = ${ownerId} and status = 'published') < ${OWNER_LIMITS.presents}
           returning id`,
        // Só depois do insert (chave estrangeira), e só se ele aconteceu (teto).
        tx`update drafts set published_present_id = ${newId}
           where id = ${draftId} and owner_id = ${ownerId} and revision = ${revision}
             and published_present_id is null
             and exists (select 1 from presents where id = ${newId})`,
        // Também trava o presente: uma remoção simultânea espera o fim da publicação.
        tx`update presents set
             creator_name = ${content.creatorName}, recipient_name = ${content.recipientName},
             relationship_date = ${content.relationshipDate}::date,
             letter_message = ${content.letter.message}, letter_signature = ${content.letter.signature},
             updated_at = now()
           where id in (${target}) and status = 'published'`,
        tx`delete from present_photos where present_id in (${target}) returning image_id`,
        tx`delete from present_gifts where present_id in (${target})`,
        tx`insert into present_photos (present_id, id, image_id, title, message, position)
           select t.id, x.id, x."imageId", x.title, x.message, x.position
           from (${target}) t
           cross join jsonb_to_recordset(${JSON.stringify(content.photos)}::jsonb)
             as x(id text, "imageId" text, title text, message text, position integer)`,
        tx`insert into present_gifts (present_id, id, type, title, message, position)
           select t.id, x.id, x.type, x.title, x.message, x.position
           from (${target}) t
           cross join jsonb_to_recordset(${JSON.stringify(content.gifts)}::jsonb)
             as x(id text, type text, title text, message text, position integer)`,
        tx`select p.id, p.status, p.created_at, p.updated_at
           from drafts d left join presents p on p.id = d.published_present_id and p.owner_id = d.owner_id
           where d.id = ${draftId} and d.owner_id = ${ownerId}`,
      ];
    },
    { isolationLevel: "ReadCommitted" },
  );

  const [locked, inserted, , , previousPhotos] = results;
  const saved = results[results.length - 1][0];
  // O rascunho mudou (ou foi apagado) entre a leitura e a transação.
  if (locked.length === 0 || !saved) throw new ApiError("conflict");
  if (!saved.id) {
    throw new ApiError(
      "invalid",
      `Você chegou ao limite de ${OWNER_LIMITS.presents} presentes publicados. Remova algum em "Meus presentes" para publicar outro.`,
    );
  }
  if (saved.status !== "published") {
    throw new ApiError("invalid", "Este presente foi removido e não pode ser publicado de novo.");
  }
  const id = String(saved.id);
  const updated = inserted.length === 0;

  // Quem já tem o link aberto vê a versão nova na próxima visita.
  revalidateTag(presentTag(id), { expire: 0 });
  revalidateTag(ownerPresentsTag(ownerId), { expire: 0 });

  // Fotos trocadas nesta versão: até agora o presente publicado ainda as usava.
  const kept = new Set(content.photos.map((photo) => photo.imageId));
  cleanUpImages(
    ownerId,
    previousPhotos.map((photo) => String(photo.image_id)).filter((imageId) => !kept.has(imageId)),
  );

  return {
    updated,
    present: {
      ...content,
      id,
      schemaVersion: 1,
      createdAt: toIso(saved.created_at),
      updatedAt: toIso(saved.updated_at),
    },
  };
}
