import { loadDraft } from "@/server/drafts";
import { requireUserId, route } from "@/server/http";

/** Rascunho não publicado mais recente, o de edição de um presente (?presente=ID) ou um específico (?rascunho=ID). */
export const GET = route(async (request: Request) => {
  const ownerId = await requireUserId();
  const query = new URL(request.url).searchParams;
  return {
    draft: await loadDraft(ownerId, { presentId: query.get("presente"), draftId: query.get("rascunho") }),
  };
});
