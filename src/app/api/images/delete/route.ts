import { deleteUnreferencedImages } from "@/server/images";
import { ApiError, readJson, requireUserId, route } from "@/server/http";

/** Apaga imagens da pessoa que não são mais usadas por rascunhos nem presentes. */
export const POST = route(async (request: Request) => {
  const ownerId = await requireUserId();
  const body = (await readJson(request)) as { ids?: unknown };
  if (!Array.isArray(body.ids) || !body.ids.every((id) => typeof id === "string")) throw new ApiError("invalid");
  return { deleted: await deleteUnreferencedImages(ownerId, body.ids) };
});
