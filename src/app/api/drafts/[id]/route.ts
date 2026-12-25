import { deleteDraft, saveDraft } from "@/server/drafts";
import { readJsonObject, requireUserId, route } from "@/server/http";

/** Grava o rascunho com controle de revisão: { draft, expectedRevision }. */
export const PUT = route(async (request: Request, { params }: RouteContext<"/api/drafts/[id]">) => {
  const ownerId = await requireUserId();
  const { id } = await params;
  return saveDraft(ownerId, id, await readJsonObject(request));
});

export const DELETE = route(async (_request: Request, { params }: RouteContext<"/api/drafts/[id]">) => {
  const ownerId = await requireUserId();
  const { id } = await params;
  await deleteDraft(ownerId, id);
  return { ok: true };
});
