import { loadDraft } from "@/server/drafts";
import { requireUserId, route } from "@/server/http";

/** Rascunho atual (ou o de edição de um presente, com ?presente=ID). */
export const GET = route(async (request: Request) => {
  const ownerId = await requireUserId();
  const presentId = new URL(request.url).searchParams.get("presente");
  return { draft: await loadDraft(ownerId, presentId) };
});
