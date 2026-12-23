import { GIFT_TYPES, type Draft, type Gift, type GiftType, type Letter, type Photo, type Present } from "../types";

/**
 * Leitura defensiva de dados vindos do armazenamento. O localStorage pode
 * conter dados corrompidos, de versões antigas ou editados manualmente; em vez
 * de confiar no JSON, verificamos cada campo e descartamos o que for inválido.
 */

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function isGiftType(value: unknown): value is GiftType {
  return typeof value === "string" && (GIFT_TYPES as readonly string[]).includes(value);
}

function parsePhotos(value: unknown): Photo[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((item) => typeof item.id === "string" && typeof item.imageId === "string")
    .map((item, index) => ({
      id: str(item.id),
      imageId: str(item.imageId),
      title: str(item.title),
      message: str(item.message),
      position: num(item.position, index),
    }))
    .sort((a, b) => a.position - b.position);
}

function parseGifts(value: unknown): Gift[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((item) => typeof item.id === "string")
    .map((item, index) => ({
      id: str(item.id),
      type: isGiftType(item.type) ? item.type : "bilhete",
      title: str(item.title),
      message: str(item.message),
      position: num(item.position, index),
    }))
    .sort((a, b) => a.position - b.position);
}

function parseLetter(value: unknown): Letter {
  if (!isRecord(value)) return { message: "", signature: "" };
  return { message: str(value.message), signature: str(value.signature) };
}

export function parseDraft(value: unknown): Draft | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  return {
    id: value.id,
    revision: num(value.revision),
    editorStep: Math.min(4, Math.max(0, Math.trunc(num(value.editorStep)))),
    publishedPresentId: typeof value.publishedPresentId === "string" ? value.publishedPresentId : null,
    createdAt: str(value.createdAt),
    updatedAt: str(value.updatedAt),
    creatorName: str(value.creatorName),
    recipientName: str(value.recipientName),
    relationshipDate: str(value.relationshipDate),
    photos: parsePhotos(value.photos),
    gifts: parseGifts(value.gifts),
    letter: parseLetter(value.letter),
  };
}

export function parsePresent(value: unknown): Present | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (typeof value.creatorName !== "string" || typeof value.recipientName !== "string") return null;
  return {
    id: value.id,
    schemaVersion: 1,
    createdAt: str(value.createdAt),
    updatedAt: str(value.updatedAt),
    creatorName: value.creatorName,
    recipientName: value.recipientName,
    relationshipDate: str(value.relationshipDate),
    photos: parsePhotos(value.photos),
    gifts: parseGifts(value.gifts),
    letter: parseLetter(value.letter),
  };
}
