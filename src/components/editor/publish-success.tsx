"use client";

import { Check, Copy, ExternalLink, Gift, PencilLine } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { StarShape } from "@/components/ui/star-shape";
import { PresentQrCode } from "@/components/experience/present-qr-code";
import { ShareButton } from "@/components/experience/share-button";
import { copyText } from "@/lib/share/share";

interface PublishSuccessProps {
  presentId: string;
  url: string;
  recipientName: string;
  updated: boolean;
  onContinueEditing: () => void;
}

/** Tela exibida após finalizar: link do presente, compartilhamento e QR Code. */
export function PublishSuccess({ presentId, url, recipientName, updated, onContinueEditing }: PublishSuccessProps) {
  const [copied, setCopied] = useState<boolean | null>(null);

  return (
    <div className="animate-fade-up flex flex-col items-center gap-6 py-4 text-center">
      <StarShape className="animate-float size-16 drop-shadow-[0_0_18px_rgba(236,217,167,0.6)]" gradientId="success-star" />
      <div className="space-y-2">
        <h1 tabIndex={-1} id="publish-title" className="font-serif text-4xl leading-tight font-semibold focus:outline-none">
          {updated ? "Presente atualizado!" : "Seu presente está pronto!"}
        </h1>
        <p className="mx-auto max-w-sm text-sage">
          A árvore de {recipientName} foi {updated ? "atualizada" : "finalizada"}. Este é o link do presente:
        </p>
      </div>

      <div className="w-full max-w-md space-y-3">
        <label htmlFor="present-link" className="sr-only">
          Link do presente
        </label>
        <div className="flex items-stretch gap-2">
          <input
            id="present-link"
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
            className="min-w-0 flex-1 rounded-xl border border-sage/25 bg-night/70 px-4 py-3 text-sm text-cream"
          />
          <Button
            variant="secondary"
            size="sm"
            className="min-h-12 shrink-0 rounded-xl"
            onClick={async () => setCopied(await copyText(url))}
            aria-label="Copiar link"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          </Button>
        </div>
        <p role="status" className="min-h-5 text-xs text-sage">
          {copied === true ? "Link copiado." : copied === false ? "Não foi possível copiar. Selecione o link acima." : ""}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <ButtonLink href={`/presente/${presentId}`} variant="primary">
            <ExternalLink className="size-4" aria-hidden="true" /> Abrir presente
          </ButtonLink>
          <ShareButton path={`/presente/${presentId}`} recipientName={recipientName} size="md" />
        </div>
      </div>

      <PresentQrCode url={url} fileName={`presente-${recipientName}`} className="pt-2" />

      <ButtonLink href="/meus-presentes" variant="ghost" size="sm">
        <Gift className="size-4" aria-hidden="true" /> Ver meus presentes
      </ButtonLink>

      <button
        type="button"
        onClick={onContinueEditing}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-sage hover:bg-cream/5 hover:text-cream"
      >
        <PencilLine className="size-4" aria-hidden="true" /> Continuar editando
      </button>
    </div>
  );
}
