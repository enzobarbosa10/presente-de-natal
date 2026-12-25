export type StorageErrorCode =
  /** Sem conexão ou o servidor não respondeu. */
  | "network"
  /** A sessão expirou ou a pessoa não está logada. */
  | "unauthorized"
  /** Outra aba ou aparelho gravou uma versão mais recente do rascunho. */
  | "conflict"
  | "not-found"
  /** O servidor recusou os dados (a mensagem específica vem dele). */
  | "invalid"
  | "unknown";

const MESSAGES: Record<StorageErrorCode, string> = {
  network: "Sem conexão com o servidor. Verifique a internet e tente de novo.",
  unauthorized: "Sua sessão expirou. Entre de novo para continuar.",
  conflict: "Este rascunho foi alterado em outra aba ou aparelho. Recarregue para continuar com a versão mais recente.",
  "not-found": "Não encontramos este item.",
  invalid: "Os dados enviados não foram aceitos.",
  unknown: "Não foi possível salvar agora. Tente de novo em instantes.",
};

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  /** Informações extras devolvidas pela API (ex.: etapa com pendências). */
  readonly details: Record<string, unknown>;
  /** Status HTTP, quando o servidor chegou a responder. */
  readonly status?: number;

  constructor(
    code: StorageErrorCode,
    options?: { cause?: unknown; message?: string; details?: Record<string, unknown>; status?: number },
  ) {
    super(options?.message || MESSAGES[code], options);
    this.name = "StorageError";
    this.code = code;
    this.details = options?.details ?? {};
    this.status = options?.status;
  }
}

export function toStorageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  if (error instanceof TypeError) return new StorageError("network", { cause: error });
  return new StorageError("unknown", { cause: error });
}

export function storageErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === "ImageProcessingError") return error.message;
  return toStorageError(error).message;
}
