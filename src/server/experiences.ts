import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { GiftExperienceRecord } from "@/features/experiences/service";
import type { GiftExperienceType } from "@/features/experiences/types";
import { createId, isValidPresentId } from "@/features/memories/utils/ids";
import { parseWordBouquetConfig } from "@/features/word-bouquet/schemas/validation";
import type { WordBouquetConfig } from "@/features/word-bouquet/types";
import { db, toIso } from "./db";
import { ApiError } from "./http";

/**
 * Experiências guardadas como configuração JSON. A Árvore de Memórias não
 * entra aqui: ela tem tabelas próprias (presents, present_photos, present_gifts).
 */
interface ConfigTypes {
  "word-bouquet": WordBouquetConfig;
}
type JsonExperienceType = keyof ConfigTypes;

const PARSERS: { [K in JsonExperienceType]: (value: unknown) => ConfigTypes[K] | null } = {
  "word-bouquet": parseWordBouquetConfig,
};

function isJsonExperienceType(value: unknown): value is JsonExperienceType {
  return typeof value === "string" && value in PARSERS;
}

export const experienceTag = (id: string) => `experience:${id}`;

export async function createExperience(
  ownerId: string,
  input: unknown,
): Promise<GiftExperienceRecord<GiftExperienceType, unknown>> {
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  if (!isJsonExperienceType(body.type)) throw new ApiError("invalid", "Tipo de experiência inválido.");
  const config = PARSERS[body.type](body.config);
  if (!config) throw new ApiError("invalid", "Configuração inválida.");
  const id = createId();
  const rows = await db()`
    insert into experiences (id, type, owner_id, config)
    values (${id}, ${body.type}, ${ownerId}, ${JSON.stringify(config)}::jsonb)
    returning created_at, updated_at`;
  return {
    id,
    type: body.type,
    schemaVersion: 1,
    config,
    createdAt: toIso(rows[0].created_at),
    updatedAt: toIso(rows[0].updated_at),
  };
}

/** Experiência pública (em cache no servidor), ou null. */
export async function getPublicExperience<T extends JsonExperienceType>(
  type: T,
  id: string,
): Promise<GiftExperienceRecord<T, ConfigTypes[T]> | null> {
  "use cache";
  cacheTag(experienceTag(id));
  cacheLife("days");
  if (!isValidPresentId(id)) return null;
  const rows = await db()`
    select * from experiences where id = ${id} and type = ${type} and status = 'published'`;
  const row = rows[0];
  if (!row) return null;
  const config = PARSERS[type](row.config) as ConfigTypes[T] | null;
  if (!config) return null;
  return { id, type, schemaVersion: 1, config, createdAt: toIso(row.created_at), updatedAt: toIso(row.updated_at) };
}

export interface ExperienceSummary {
  id: string;
  type: JsonExperienceType;
  createdAt: string;
}

export async function listOwnerExperiences(ownerId: string): Promise<ExperienceSummary[]> {
  const rows = await db()`
    select id, type, created_at from experiences
    where owner_id = ${ownerId} and status = 'published'
    order by created_at desc`;
  return rows
    .filter((row) => isJsonExperienceType(row.type))
    .map((row) => ({ id: String(row.id), type: row.type as JsonExperienceType, createdAt: toIso(row.created_at) }));
}
