import "server-only";

/** Tetos por pessoa, checados só na criação: conter abuso, não limitar o uso normal. */
export const OWNER_LIMITS = {
  images: 300,
  /** Rascunhos ainda não publicados. */
  drafts: 20,
  /** Presentes publicados. */
  presents: 30,
  /** Buquês publicados. */
  experiences: 50,
} as const;
