// Dublê do Vercel Blob: guarda o que seria apagado e reproduz a parte do
// upload em que o servidor decide se entrega ou não o token ao navegador.
export const deletedUrls = [];

export function resetBlob() {
  deletedUrls.length = 0;
}

export async function del(urls) {
  deletedUrls.push(...[urls].flat());
}

export async function handleUpload({ body, onBeforeGenerateToken }) {
  if (body.type !== "blob.generate-client-token") return { type: body.type, response: "ok" };
  const { pathname, clientPayload = null, multipart = false } = body.payload;
  const options = await onBeforeGenerateToken(pathname, clientPayload, multipart);
  return { type: body.type, clientToken: "token-de-teste", options };
}

export async function upload() {
  throw new Error("Upload não disponível nos testes.");
}
