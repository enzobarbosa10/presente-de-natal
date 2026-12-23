import type { StoredExperience } from "@/lib/storage/experience-store";
import { apiFetch } from "@/lib/api/client";
import type { GiftExperienceType } from "./types";

/**
 * Camada tipada das experiências publicadas (buquê e futuras modalidades).
 * O registro é gravado no servidor e ganha um link que abre em qualquer aparelho.
 */

export type GiftExperienceRecord<TType extends GiftExperienceType, TConfig> = StoredExperience<TType, TConfig>;

/** Publica a configuração e devolve o registro com o id do link. Exige login. */
export function saveGiftExperience<TType extends GiftExperienceType, TConfig>(
  type: TType,
  config: TConfig,
): Promise<GiftExperienceRecord<TType, TConfig>> {
  return apiFetch<GiftExperienceRecord<TType, TConfig>>("/api/experiences", {
    method: "POST",
    body: { type, config },
  });
}

export { isValidPresentId as isValidExperienceId } from "@/features/memories/utils/ids";
