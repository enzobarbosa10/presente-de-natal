import { deleteUnreferencedImages, MAX_IMAGE_IDS } from "@/server/images";
import { ApiError, readJsonObject, requireUserId, route } from "@/server/http";

/** Apaga imagens da pessoa que não são mais usadas por rascunhos nem presentes. */
export const POST = route(async (request: Request) => {
  const ownerId = await requireUserId();
  const { ids } = await readJsonObject(request);
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) throw new ApiError("invalid");
  if (ids.length > MAX_IMAGE_IDS) throw new ApiError("invalid", `Apague no máximo ${MAX_IMAGE_IDS} fotos por vez.`);
  return { deleted: await deleteUnreferencedImages(ownerId, ids) };
});
