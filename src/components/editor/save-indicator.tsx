import { Check, CloudAlert, LoaderCircle, RefreshCw } from "lucide-react";
import type { SaveStatus } from "@/features/memories/hooks/use-draft-editor";

interface SaveIndicatorProps {
  status: SaveStatus;
  onRetry: () => void;
  onReload: () => void;
}

/**
 * Indicador do rascunho. "Rascunho salvo" só aparece depois de uma gravação
 * confirmada; falhas e conflitos são exibidos com ação de recuperação.
 */
export function SaveIndicator({ status, onRetry, onReload }: SaveIndicatorProps) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-9 items-center text-xs font-medium">
      {status === "pending" ? (
        <span className="inline-flex items-center gap-1.5 text-sage">
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> Salvando…
        </span>
      ) : null}
      {status === "saved" ? (
        <span className="inline-flex items-center gap-1.5 text-sage">
          <Check className="size-3.5 text-gold-400" aria-hidden="true" /> Rascunho salvo
        </span>
      ) : null}
      {status === "error" ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-berry-400/50 px-3 text-berry-400 hover:bg-berry-500/15"
        >
          <CloudAlert className="size-3.5" aria-hidden="true" /> Não salvo · Tentar de novo
        </button>
      ) : null}
      {status === "conflict" ? (
        <button
          type="button"
          onClick={onReload}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-gold-500/50 px-3 text-gold-300 hover:bg-gold-500/10"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" /> Alterado em outra aba · Recarregar
        </button>
      ) : null}
    </div>
  );
}
