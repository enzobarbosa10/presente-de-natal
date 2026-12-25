import { createExperience } from "@/server/experiences";
import { readJsonObject, requireUserId, route } from "@/server/http";

/** Publica uma experiência baseada em configuração (ex.: buquê): { type, config }. */
export const POST = route(async (request: Request) => {
  const ownerId = await requireUserId();
  return createExperience(ownerId, await readJsonObject(request));
});
