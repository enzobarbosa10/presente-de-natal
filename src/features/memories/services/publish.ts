import { hasErrors, validateByStep } from "../schemas/validation";
import type { Draft, Present } from "../types";
import type { MemoriesRepository } from "./repository";
import { StorageError } from "@/lib/storage/errors";

export class PublishValidationError extends Error {
  /** Índice da primeira etapa do editor com pendências. */
  readonly step: number;

  constructor(step: number) {
    super("Ainda há informações pendentes no presente.");
    this.name = "PublishValidationError";
    this.step = step;
  }
}

/**
 * Publica o rascunho como presente com link público.
 *
 * Valida antes no navegador (para levar a pessoa à etapa certa sem esperar a
 * rede). O servidor valida de novo o rascunho gravado com as mesmas regras.
 * Se o rascunho já foi publicado, o mesmo presente (e o mesmo link) é atualizado.
 * O rascunho precisa estar gravado antes (o editor chama `saveNow`); conflito de
 * revisão chega a quem chamou como StorageError("conflict").
 */
export async function publishDraft(
  draft: Draft,
  memories: MemoriesRepository,
  now: Date,
  expectedRevision?: number,
): Promise<{ present: Present; updated: boolean }> {
  const invalidStep = validateByStep(draft, now).findIndex(hasErrors);
  if (invalidStep !== -1) throw new PublishValidationError(invalidStep);
  try {
    return await memories.publishDraft(draft.id, expectedRevision);
  } catch (error) {
    const step = error instanceof StorageError ? error.details.step : undefined;
    if (typeof step === "number") throw new PublishValidationError(step);
    throw error;
  }
}
