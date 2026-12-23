import { LIMITS } from "../constants";
import type { FieldErrors, Gift, Letter, Photo, PresentContent } from "../types";
import { calendarDateFrom, compareDates, parseIsoDate } from "../utils/dates";

/**
 * Regras de validação do conteúdo do presente, centralizadas para que o
 * editor, a publicação e (no futuro) a API usem exatamente as mesmas regras.
 * As chaves de erro coincidem com os ids dos campos do formulário, o que
 * permite levar o foco ao primeiro campo inválido.
 */

export const fieldIds = {
  creatorName: "creatorName",
  recipientName: "recipientName",
  relationshipDate: "relationshipDate",
  photos: "photos",
  photoTitle: (id: string) => `photo-${id}-title`,
  photoMessage: (id: string) => `photo-${id}-message`,
  gifts: "gifts",
  giftTitle: (id: string) => `gift-${id}-title`,
  giftMessage: (id: string) => `gift-${id}-message`,
  letterMessage: "letterMessage",
  letterSignature: "letterSignature",
} as const;

function validateName(value: string, label: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `Informe ${label}.`;
  if (trimmed.length < 2) return "Use pelo menos 2 caracteres.";
  if (trimmed.length > LIMITS.nameMax) return `Use no máximo ${LIMITS.nameMax} caracteres.`;
  return null;
}

export function validateRelationshipDate(value: string, now: Date): string | null {
  if (!value) return "Informe a data em que vocês começaram a namorar.";
  const date = parseIsoDate(value);
  if (!date) return "Data inválida. Confira dia, mês e ano.";
  if (date.year < 1900) return "Confira o ano informado.";
  if (compareDates(date, calendarDateFrom(now)) > 0) return "A data não pode estar no futuro.";
  return null;
}

export function validateCouple(content: PresentContent, now: Date): FieldErrors {
  const errors: FieldErrors = {};
  const creator = validateName(content.creatorName, "o seu nome");
  if (creator) errors[fieldIds.creatorName] = creator;
  const recipient = validateName(content.recipientName, "o nome de quem vai receber");
  if (recipient) errors[fieldIds.recipientName] = recipient;
  const date = validateRelationshipDate(content.relationshipDate, now);
  if (date) errors[fieldIds.relationshipDate] = date;
  return errors;
}

export function validatePhotos(photos: Photo[]): FieldErrors {
  const errors: FieldErrors = {};
  if (photos.length < LIMITS.photosMin) errors[fieldIds.photos] = "Adicione pelo menos uma fotografia.";
  if (photos.length > LIMITS.photosMax)
    errors[fieldIds.photos] = `Use no máximo ${LIMITS.photosMax} fotografias.`;
  for (const photo of photos) {
    if (photo.title.trim().length > LIMITS.photoTitleMax)
      errors[fieldIds.photoTitle(photo.id)] = `Use no máximo ${LIMITS.photoTitleMax} caracteres.`;
    if (photo.message.trim().length > LIMITS.photoMessageMax)
      errors[fieldIds.photoMessage(photo.id)] = `Use no máximo ${LIMITS.photoMessageMax} caracteres.`;
  }
  return errors;
}

export function validateGifts(gifts: Gift[]): FieldErrors {
  const errors: FieldErrors = {};
  if (gifts.length < LIMITS.giftsMin) errors[fieldIds.gifts] = "Adicione pelo menos um presente.";
  if (gifts.length > LIMITS.giftsMax) errors[fieldIds.gifts] = `Use no máximo ${LIMITS.giftsMax} presentes.`;
  for (const gift of gifts) {
    const title = gift.title.trim();
    const message = gift.message.trim();
    if (!title) errors[fieldIds.giftTitle(gift.id)] = "Dê um título ao presente.";
    else if (title.length > LIMITS.giftTitleMax)
      errors[fieldIds.giftTitle(gift.id)] = `Use no máximo ${LIMITS.giftTitleMax} caracteres.`;
    if (!message) errors[fieldIds.giftMessage(gift.id)] = "Escreva o recado deste presente.";
    else if (message.length > LIMITS.giftMessageMax)
      errors[fieldIds.giftMessage(gift.id)] = `Use no máximo ${LIMITS.giftMessageMax} caracteres.`;
  }
  return errors;
}

export function validateLetter(letter: Letter): FieldErrors {
  const errors: FieldErrors = {};
  const message = letter.message.trim();
  const signature = letter.signature.trim();
  if (!message) errors[fieldIds.letterMessage] = "Escreva a carta da estrela.";
  else if (message.length < LIMITS.letterMin)
    errors[fieldIds.letterMessage] = `Escreva pelo menos ${LIMITS.letterMin} caracteres.`;
  else if (message.length > LIMITS.letterMax)
    errors[fieldIds.letterMessage] = `Use no máximo ${LIMITS.letterMax} caracteres.`;
  if (!signature) errors[fieldIds.letterSignature] = "Assine a carta.";
  else if (signature.length > LIMITS.signatureMax)
    errors[fieldIds.letterSignature] = `Use no máximo ${LIMITS.signatureMax} caracteres.`;
  return errors;
}

/** Erros agrupados por etapa do editor (0 a 3). A revisão (4) não tem campos próprios. */
export function validateByStep(content: PresentContent, now: Date): FieldErrors[] {
  return [
    validateCouple(content, now),
    validatePhotos(content.photos),
    validateGifts(content.gifts),
    validateLetter(content.letter),
    {},
  ];
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Normaliza o conteúdo antes de publicar: remove espaços extras e recalcula posições. */
export function normalizeContent(content: PresentContent): PresentContent {
  return {
    creatorName: content.creatorName.trim(),
    recipientName: content.recipientName.trim(),
    relationshipDate: content.relationshipDate,
    photos: content.photos.map((photo, index) => ({
      ...photo,
      title: photo.title.trim(),
      message: photo.message.trim(),
      position: index,
    })),
    gifts: content.gifts.map((gift, index) => ({
      ...gift,
      title: gift.title.trim(),
      message: gift.message.trim(),
      position: index,
    })),
    letter: { message: content.letter.message.trim(), signature: content.letter.signature.trim() },
  };
}
