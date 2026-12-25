import { requireUserId, route } from "@/server/http";
import { removeExperience } from "@/server/experiences";

/** Remove uma experiência (ex.: buquê) da própria pessoa: o link deixa de abrir. */
export const DELETE = route(async (_request: Request, { params }: RouteContext<"/api/experiences/[id]">) => {
  const ownerId = await requireUserId();
  const { id } = await params;
  await removeExperience(ownerId, id);
  return { ok: true };
});
