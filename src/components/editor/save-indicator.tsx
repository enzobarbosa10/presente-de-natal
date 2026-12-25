import { Check, CloudAlert, LoaderCircle, RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import type { SaveStatus } from "@/features/memories/hooks/use-draft-editor";

interface SaveIndicatorProps {
  status: SaveStatus;
  onRetry: () => void;
  onReload: () => void;
}

/**
 * Indicador do rascunho. "Rascunho salvo" só aparece depois de uma gravação
 * confirmada; falhas e conflitos são exibidos com ação de recuperação.
 *
 * O autosave não é anunciado (seria uma interrupção a cada pausa na digitação),
 * e o editor já anuncia as falhas. Só o resultado de um pedido explícito é lido.
 */
export function SaveIndicator({ status, onRetry, onReload }: SaveIndicatorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [requested, setRequested] = useState(false);

  /** O botão some assim que a ação começa: o foco fica no indicador, que passa a anunciar o resultado. */
  function run(action: () => void) {
    ref.current?.focus();
    setRequested(true);
    action();
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      onBlur={(event) => {
        if (event.target === event.currentTarget) setRequested(false);
      }}
      className="flex min-h-11 items-center text-xs font-medium focus:outline-none"
    >
      <span role="status" className="sr-only">
        {requested && status === "pending" ? "Salvando…" : null}
        {requested && status === "saved" ? "Rascunho salvo" : null}
      </span>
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
          onClick={() => run(onRetry)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-berry-400/50 px-3 text-berry-300 hover:bg-berry-500/15"
        >
          <CloudAlert className="size-3.5" aria-hidden="true" /> Não salvo · Tentar de novo
        </button>
      ) : null}
      {status === "conflict" ? (
        <button
          type="button"
          onClick={() => run(onReload)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-gold-500/50 px-3 text-gold-300 hover:bg-gold-500/10"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" /> Alterado em outra aba · Recarregar
        </button>
      ) : null}
    </div>
  );
}
