import { StorageError, type StorageErrorCode } from "@/lib/storage/errors";

const CODES: Record<number, StorageErrorCode> = {
  401: "unauthorized",
  403: "unauthorized",
  404: "not-found",
  409: "conflict",
  413: "invalid",
  422: "invalid",
};

interface ApiFetchOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Mantém a requisição viva ao fechar a aba (gravação no `pagehide`). */
  keepalive?: boolean;
}

/**
 * Chamada à API do próprio site. Erros viram StorageError com mensagem
 * amigável: a do servidor para dados recusados, ou a padrão do código.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      keepalive: options.keepalive,
      cache: "no-store",
    });
  } catch (error) {
    throw new StorageError("network", { cause: error });
  }

  if (response.ok) return (await response.json()) as T;

  const payload = (await response.json().catch(() => null)) as { error?: Record<string, unknown> } | null;
  const code = CODES[response.status] ?? "unknown";
  const serverMessage = typeof payload?.error?.message === "string" ? payload.error.message : undefined;
  throw new StorageError(code, {
    // Mensagens do servidor só são exibidas quando explicam o que corrigir.
    message: code === "invalid" || code === "not-found" ? serverMessage : undefined,
    details: payload?.error ?? {},
  });
}
