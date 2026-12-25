import { publishDraft } from "@/server/publish";
import { readJsonObject, requireUserId, route } from "@/server/http";

/** Publica o rascunho gravado: { draftId, expectedRevision? }. Devolve o presente e se foi atualização. */
export const POST = route(async (request: Request) => {
  const ownerId = await requireUserId();
  const body = await readJsonObject(request);
  return publishDraft(ownerId, body.draftId, body.expectedRevision);
});
