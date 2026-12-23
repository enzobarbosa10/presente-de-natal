export type ShareOutcome =
  /** Compartilhado pela folha nativa do sistema (Web Share API). */
  | "shared"
  /** A pessoa fechou a folha de compartilhamento: não é erro. */
  | "cancelled"
  /** Link copiado para a área de transferência. */
  | "copied"
  /** Nenhuma API disponível: a interface deve exibir o link para cópia manual. */
  | "manual";

export interface ShareData {
  url: string;
  title: string;
  text: string;
}

/**
 * Compartilha um link com degradação progressiva:
 * 1. Web Share API (celulares);
 * 2. Clipboard API;
 * 3. "manual" — a interface mostra um campo com o link selecionável.
 */
export async function shareLink(data: ShareData): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    const payload = { url: data.url, title: data.title, text: data.text };
    if (!navigator.canShare || navigator.canShare(payload)) {
      try {
        await navigator.share(payload);
        return "shared";
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
        // Outros erros (ex.: permissão negada) seguem para o próximo método.
      }
    }
  }
  return (await copyText(data.url)) ? "copied" : "manual";
}

export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
