import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isUploadPath } from "@/features/memories/utils/image-paths";
import { assertCanUploadImages, IMAGE_CONTENT_TYPES, IMAGE_MAX_BYTES, THUMB_MAX_BYTES } from "@/server/images";
import { ApiError, readJsonObject, requireUserId, route } from "@/server/http";

/** Dá tempo a uma conexão lenta, sem deixar o token útil por uma hora (padrão do pacote). */
const TOKEN_VALIDITY_MS = 10 * 60 * 1000;

/**
 * Gera o token para o navegador enviar a imagem (já comprimida) direto ao
 * Vercel Blob, sem passar o arquivo pelo servidor.
 */
export const POST = route(async (request: Request) => {
  const body = await readJsonObject(request);
  if (typeof body.payload !== "object" || body.payload === null) throw new ApiError("invalid");
  // O pedido de token exige login; o aviso de conclusão vem do próprio Blob (assinado).
  if (body.type === "blob.generate-client-token") {
    const ownerId = await requireUserId();
    if (!isUploadPath(String((body.payload as Record<string, unknown>).pathname))) {
      throw new ApiError("invalid", "Caminho de imagem inválido.");
    }
    await assertCanUploadImages(ownerId);
  } else if (body.type !== "blob.upload-completed") {
    throw new ApiError("invalid");
  }
  return handleUpload({
    request,
    body: body as unknown as HandleUploadBody,
    onBeforeGenerateToken: async (pathname) => ({
      allowedContentTypes: IMAGE_CONTENT_TYPES,
      maximumSizeInBytes: pathname.includes("-thumb.") ? THUMB_MAX_BYTES : IMAGE_MAX_BYTES,
      validUntil: Date.now() + TOKEN_VALIDITY_MS,
      addRandomSuffix: true,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    }),
  }).catch((error: unknown) => {
    // Aviso de conclusão sem assinatura válida é pedido recusado, não falha nossa.
    if (error instanceof Error && error.message.includes("callback signature")) throw new ApiError("forbidden");
    throw error;
  });
});
