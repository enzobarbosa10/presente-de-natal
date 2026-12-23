import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { IMAGE_CONTENT_TYPES, IMAGE_MAX_BYTES, IMAGE_PATH_PREFIX } from "@/server/images";
import { ApiError, readJson, requireUserId, route } from "@/server/http";

/**
 * Gera o token para o navegador enviar a imagem (já comprimida) direto ao
 * Vercel Blob, sem passar o arquivo pelo servidor.
 */
export const POST = route(async (request: Request) => {
  const body = (await readJson(request)) as HandleUploadBody;
  // O pedido de token exige login; o aviso de conclusão vem do próprio Blob (assinado).
  if (body.type === "blob.generate-client-token") await requireUserId();
  return handleUpload({
    request,
    body,
    onBeforeGenerateToken: async (pathname) => {
      if (!pathname.startsWith(IMAGE_PATH_PREFIX) || pathname.includes("..")) {
        throw new ApiError("invalid", "Caminho de imagem inválido.");
      }
      return {
        allowedContentTypes: IMAGE_CONTENT_TYPES,
        maximumSizeInBytes: IMAGE_MAX_BYTES,
        addRandomSuffix: true,
        cacheControlMaxAge: 60 * 60 * 24 * 365,
      };
    },
  });
});
