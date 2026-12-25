// Conteúdo de exemplo dos testes.
export const OWNER = "user_ana";
export const DRAFT_ID = "rascunho1234";
export const PRESENT_ID = "presente1234";

/** Id de imagem (16 caracteres) derivado de um número. */
export const imageId = (index) => `imagem${String(index).padStart(10, "0")}`;

export function photo(index, change = {}) {
  return { id: `foto${index}`, imageId: imageId(index), title: "Praia", message: "Nosso dia", position: index, ...change };
}

export function gift(index, change = {}) {
  return { id: `vale${index}`, type: "vale", title: "Jantar", message: "Feito por mim", position: index, ...change };
}

export function validContent(change = {}) {
  return {
    creatorName: "Ana Souza",
    recipientName: "Bia Lima",
    relationshipDate: "2021-02-14",
    photos: [photo(0), photo(1)],
    gifts: [gift(0)],
    letter: { message: "Uma carta com mais de vinte caracteres.", signature: "Ana" },
    ...change,
  };
}

export function validDraft(change = {}) {
  return {
    id: DRAFT_ID,
    revision: 3,
    editorStep: 4,
    publishedPresentId: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-02T10:00:00.000Z",
    ...validContent(),
    ...change,
  };
}

/** Linha da tabela drafts, como o driver devolve. */
export function draftRow(change = {}) {
  return {
    id: DRAFT_ID,
    owner_id: OWNER,
    revision: 3,
    editor_step: 4,
    published_present_id: null,
    content: validContent(),
    created_at: new Date("2026-12-01T10:00:00Z"),
    updated_at: new Date("2026-12-02T10:00:00Z"),
    ...change,
  };
}
