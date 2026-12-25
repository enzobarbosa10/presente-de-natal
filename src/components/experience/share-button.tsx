"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { copyText, shareLink } from "@/lib/share/share";

interface ShareButtonProps {
  /** Caminho do presente (ex.: /presente/abc). A URL completa é montada no clique. */
  path: string;
  recipientName?: string;
  /** Título e mensagem enviados junto do link (padrão: textos da árvore). */
  title?: string;
  text?: string;
  variant?: "primary" | "secondary";
  size?: "sm" | "md";
  className?: string;
}

/**
 * Compartilhar com degradação progressiva: Web Share → área de transferência →
 * campo com o link selecionável. O feedback "Link copiado" é anunciado a leitores de tela.
 */
export function ShareButton({
  path,
  recipientName,
  title = "Árvore de Memórias",
  text = `Um presente de Natal para ${recipientName || "você"}.`,
  variant = "secondary",
  size = "sm",
  className = "",
}: ShareButtonProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function flash(message: string) {
    setFeedback(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFeedback(null), 2600);
  }

  async function handleShare() {
    const url = new URL(path, window.location.origin).toString();
    const outcome = await shareLink({ url, title, text });
    if (outcome === "copied") flash("Link copiado");
    if (outcome === "manual") setManualUrl(url);
  }

  return (
    <>
      <Button variant={variant} size={size} onClick={handleShare} className={className}>
        {feedback ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
        {feedback ?? "Compartilhar"}
      </Button>
      <span className="sr-only" role="status">
        {feedback}
      </span>
      <ManualShareDialog open={manualUrl !== null} url={manualUrl ?? ""} onClose={() => setManualUrl(null)} />
    </>
  );
}

function ManualShareDialog({ open, url, onClose }: { open: boolean; url: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  return (
    <Modal open={open} onClose={onClose} title="Copie o link" size="sm">
      <div className="space-y-4 px-6 pt-3 pb-6">
        <p className="text-sm text-sage">
          Seu navegador não permitiu copiar automaticamente. Selecione o link abaixo e copie manualmente.
        </p>
        <label htmlFor="share-link" className="sr-only">
          Link
        </label>
        <input
          id="share-link"
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-xl border border-sage/55 bg-night/70 px-4 py-3 text-sm text-cream"
        />
        <Button
          variant="primary"
          size="sm"
          className="w-full"
          onClick={async () => setCopied(await copyText(url))}
        >
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? "Copiado" : "Tentar copiar novamente"}
        </Button>
        <span className="sr-only" role="status">
          {copied ? "Link copiado" : null}
        </span>
      </div>
    </Modal>
  );
}
