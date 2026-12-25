import "server-only";
import { auth } from "@clerk/nextjs/server";
import { unstable_rethrow } from "next/navigation";

export type ApiErrorCode = "unauthorized" | "forbidden" | "not-found" | "conflict" | "invalid" | "too-large" | "unknown";

const STATUS: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  "not-found": 404,
  conflict: 409,
  invalid: 422,
  "too-large": 413,
  unknown: 500,
};

/** Erro com código conhecido, convertido em resposta JSON pelo `route()`. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: ApiErrorCode, message?: string, details?: Record<string, unknown>) {
    super(message ?? code);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
  }
}

/** Id do usuário logado (Clerk) ou ApiError("unauthorized"). */
export async function requireUserId(): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new ApiError("unauthorized");
  return userId;
}

const MAX_BODY_BYTES = 256 * 1024;

/** Lê o corpo sem passar do limite, mesmo que o content-length falte ou minta. */
async function readBody(request: Request): Promise<string> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) throw new ApiError("too-large");
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new ApiError("too-large");
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** Lê o corpo JSON com limite de tamanho (rascunhos são só texto). */
export async function readJson(request: Request): Promise<unknown> {
  const text = await readBody(request);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("invalid", "JSON inválido.");
  }
}

/** Como `readJson`, mas exige um objeto: `null`, listas e valores soltos viram 422. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const body = await readJson(request);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ApiError("invalid", "Corpo inválido.");
  }
  return body as Record<string, unknown>;
}

/** Respostas da API dependem de quem está logado: nada de cache no caminho. */
function noStore(response: Response): Response {
  if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");
  return response;
}

/** Envolve um handler: devolve JSON e converte erros em status HTTP. */
export function route<TArgs extends unknown[]>(handler: (...args: TArgs) => Promise<unknown>) {
  return async (...args: TArgs): Promise<Response> => {
    try {
      const result = await handler(...args);
      if (result instanceof Response) return result;
      return noStore(Response.json(result ?? null));
    } catch (error) {
      // Sinais internos do Next (rota dinâmica, redirect, notFound) seguem adiante.
      unstable_rethrow(error);
      if (error instanceof ApiError) {
        return noStore(
          Response.json(
            {
              error: {
                ...error.details,
                code: error.code,
                // Sem mensagem própria, o cliente usa o texto padrão do código.
                message: error.message === error.code ? undefined : error.message,
              },
            },
            { status: STATUS[error.code] },
          ),
        );
      }
      console.error(error);
      return noStore(Response.json({ error: { code: "unknown", message: "Erro interno." } }, { status: 500 }));
    }
  };
}
