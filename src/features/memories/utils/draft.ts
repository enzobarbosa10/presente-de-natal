import type { Draft, Gift, GiftType } from "../types";
import { createId } from "./ids";

export function createGift(type: GiftType = "vale", position = 0): Gift {
  return { id: createId(10), type, title: "", message: "", position };
}

export function createEmptyDraft(): Draft {
  const now = new Date().toISOString();
  return {
    id: createId(),
    revision: 0,
    editorStep: 0,
    publishedPresentId: null,
    createdAt: now,
    updatedAt: now,
    creatorName: "",
    recipientName: "",
    relationshipDate: "",
    photos: [],
    gifts: [createGift("vale", 0)],
    letter: { message: "", signature: "" },
  };
}

/** Move um item da lista e recalcula as posições. */
export function moveItem<T extends { position: number }>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return [...items];
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next.map((item, index) => ({ ...item, position: index }));
}

export function withPositions<T extends { position: number }>(items: readonly T[]): T[] {
  return items.map((item, index) => ({ ...item, position: index }));
}

/** Iniciais para o selo de cera da carta (ex.: "Ana Souza" → "AS"). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "♥";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}
