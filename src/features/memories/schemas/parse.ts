import { LIMITS } from "../constants";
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

/** NUL e surrogates soltos (metade de um emoji): o Postgres recusa os dois em text e jsonb. */
const UNSTORABLE_CHARS = /[\u0000\ud800-\udfff]/gu;

/**
 * Folga sobre o limite de cada campo. O editor aceita passar um pouco do limite
 * (e mostra o erro); aqui só cortamos o que nunca viria dele.
 */
const TEXT_SLACK = 4;
const ID_MAX = 64;
const DATE_MAX = 64;

function str(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const clean = value.replace(UNSTORABLE_CHARS, "");
  if (clean.length <= max) return clean;
  // A validação ignora espaços nas pontas, então eles saem antes de cortar
  // conteúdo. O corte pode partir um emoji: a segunda limpeza remove a sobra.
  return clean.trim().slice(0, max).replace(UNSTORABLE_CHARS, "");
}

/** Texto digitado pela pessoa, com folga sobre o limite do campo. */
function text(value: unknown, limit: number): string {
  return str(value, limit * TEXT_SLACK);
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
      id: str(item.id, ID_MAX),
      imageId: str(item.imageId, ID_MAX),
      title: text(item.title, LIMITS.photoTitleMax),
      message: text(item.message, LIMITS.photoMessageMax),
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
      id: str(item.id, ID_MAX),
      type: isGiftType(item.type) ? item.type : "bilhete",
      title: text(item.title, LIMITS.giftTitleMax),
      message: text(item.message, LIMITS.giftMessageMax),
      position: num(item.position, index),
    }))
    .sort((a, b) => a.position - b.position);
}

function parseLetter(value: unknown): Letter {
  if (!isRecord(value)) return { message: "", signature: "" };
  return {
    message: text(value.message, LIMITS.letterMax),
    signature: text(value.signature, LIMITS.signatureMax),
  };
}

export function parseDraft(value: unknown): Draft | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  return {
    id: value.id,
    revision: num(value.revision),
    editorStep: Math.min(4, Math.max(0, Math.trunc(num(value.editorStep)))),
    publishedPresentId: typeof value.publishedPresentId === "string" ? value.publishedPresentId : null,
    createdAt: str(value.createdAt, DATE_MAX),
    updatedAt: str(value.updatedAt, DATE_MAX),
    creatorName: text(value.creatorName, LIMITS.nameMax),
    recipientName: text(value.recipientName, LIMITS.nameMax),
    relationshipDate: str(value.relationshipDate, DATE_MAX),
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
    createdAt: str(value.createdAt, DATE_MAX),
    updatedAt: str(value.updatedAt, DATE_MAX),
    creatorName: value.creatorName,
    recipientName: value.recipientName,
    relationshipDate: str(value.relationshipDate, DATE_MAX),
    photos: parsePhotos(value.photos),
    gifts: parseGifts(value.gifts),
    letter: parseLetter(value.letter),
  };
}
