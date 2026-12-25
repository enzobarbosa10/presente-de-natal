import { requireUserId, route } from "@/server/http";
import { removePresent } from "@/server/presents";

/** Remove um presente da própria pessoa: o link deixa de abrir. */
export const DELETE = route(async (_request: Request, { params }: RouteContext<"/api/presents/[id]">) => {
  const ownerId = await requireUserId();
  const { id } = await params;
  await removePresent(ownerId, id);
  return { ok: true };
});
