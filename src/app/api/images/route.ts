import { getImages, registerImage } from "@/server/images";
import { readJsonObject, requireUserId, route } from "@/server/http";

/** URLs das imagens pelos ids (?ids=a,b). Ids são aleatórios e só aparecem em presentes. */
export const GET = route(async (request: Request) => {
  const ids = new URL(request.url).searchParams.get("ids")?.split(",") ?? [];
  return { images: await getImages(ids) };
});

/** Registra uma imagem já enviada ao Blob como pertencente à pessoa logada. */
export const POST = route(async (request: Request) => {
  const ownerId = await requireUserId();
  return registerImage(ownerId, await readJsonObject(request));
});
