import { publishDraft } from "@/server/publish";
import { readJson, requireUserId, route } from "@/server/http";

/** Publica o rascunho gravado: { draftId }. Devolve o presente e se foi atualização. */
export const POST = route(async (request: Request) => {
  const ownerId = await requireUserId();
  const body = (await readJson(request)) as { draftId?: unknown };
  return publishDraft(ownerId, body.draftId);
});
