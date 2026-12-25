import { StorageError, type StorageErrorCode } from "@/lib/storage/errors";

const CODES: Record<number, StorageErrorCode> = {
  401: "unauthorized",
  403: "unauthorized",
  404: "not-found",
  409: "conflict",
  413: "invalid",
  422: "invalid",
};

/** O navegador recusa `keepalive` com corpo acima de 64 KB; deixamos uma folga. */
const KEEPALIVE_MAX_BYTES = 60 * 1024;
const SAFE_TIMEOUT_MS = 30_000;
const RETRY_DELAY_MS = 800;

interface ApiFetchOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Mantém a requisição viva ao fechar a aba (gravação no `pagehide`). */
  keepalive?: boolean;
  /**
   * Repete uma vez em falha de rede ou erro 5xx. Só para chamadas em que
   * repetir dá o mesmo resultado: a primeira pode ter chegado ao servidor.
   */
  idempotent?: boolean;
}

/**
 * Chamada à API do próprio site. Erros viram StorageError com mensagem
 * amigável: a do servidor para dados recusados, ou a padrão do código.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (!options.idempotent || !isTransient(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return request<T>(path, options);
  }
}

function isTransient(error: unknown): boolean {
  return error instanceof StorageError && (error.code === "network" || (error.status ?? 0) >= 500);
}

async function request<T>(path: string, options: ApiFetchOptions): Promise<T> {
  const method = options.method ?? "GET";
  const body = options.body === undefined ? undefined : JSON.stringify(options.body);
  // Corpo grande demais segue sem keepalive: pode não terminar se a aba fechar,
  // mas com keepalive falharia sempre.
  const keepalive =
    options.keepalive && (body === undefined || new TextEncoder().encode(body).byteLength <= KEEPALIVE_MAX_BYTES);
  // Sem prazo para as demais gravações: abortar no navegador não desfaz o que o
  // servidor já gravou, e a tentativa seguinte acusaria um conflito falso.
  const timed = method === "GET" || options.idempotent;

  let response: Response;
  let text: string;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body,
      keepalive,
      cache: "no-store",
      signal: timed ? AbortSignal.timeout(SAFE_TIMEOUT_MS) : undefined,
    });
    text = await response.text();
  } catch (error) {
    throw new StorageError("network", { cause: error });
  }

  // Proxies e páginas de erro da hospedagem podem responder HTML.
  let payload: unknown;
  let parseError: unknown;
  try {
    payload = JSON.parse(text);
  } catch (error) {
    parseError = error;
  }

  if (response.ok) {
    if (parseError) throw new StorageError("unknown", { cause: parseError, status: response.status });
    return payload as T;
  }

  const serverError = (payload as { error?: unknown } | null | undefined)?.error;
  const details =
    typeof serverError === "object" && serverError !== null ? (serverError as Record<string, unknown>) : {};
  const code = CODES[response.status] ?? "unknown";
  throw new StorageError(code, {
    // Mensagens do servidor só são exibidas quando explicam o que corrigir.
    message:
      (code === "invalid" || code === "not-found") && typeof details.message === "string"
        ? details.message
        : undefined,
    details,
    status: response.status,
  });
}
