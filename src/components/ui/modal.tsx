"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Título acessível do diálogo (pode ser visualmente oculto). */
  title: string;
  hideTitle?: boolean;
  children: ReactNode;
  /** Largura máxima do conteúdo. */
  size?: "sm" | "md" | "lg";
  /** Superfície: escura (padrão) ou papel (carta). */
  tone?: "night" | "paper" | "bare";
}

const sizes = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-lg" };
const tones = {
  night: "card-surface bg-pine-900 text-cream",
  paper: "paper-texture text-ink",
  bare: "bg-transparent text-cream",
};

/**
 * Modal baseado no <dialog> nativo: foco preso no diálogo, tecla Esc, área
 * inerte ao redor e anúncio para leitores de tela vêm do próprio navegador.
 * Ao fechar, o foco volta automaticamente para o elemento que o abriu.
 */
export function Modal({ open, onClose, title, hideTitle = false, children, size = "md", tone = "night" }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        // Clique no fundo (fora do conteúdo) fecha o modal.
        if (event.target === event.currentTarget) onClose();
      }}
      className={`m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] ${sizes[size]} overflow-visible bg-transparent p-0 text-cream`}
    >
      {open ? (
        <div
          className={`animate-dialog relative max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-3xl ${tones[tone]}`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`absolute top-3 right-3 z-20 grid size-11 place-items-center rounded-full transition-colors ${
              tone === "paper" ? "text-ink/70 hover:bg-ink/10" : "bg-night/40 text-cream/80 hover:bg-night/70 hover:text-cream"
            }`}
            aria-label="Fechar"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
          {/* Com hideTitle, o conteúdo traz o próprio título e o diálogo é nomeado pelo aria-label. */}
          {hideTitle ? null : <h2 className="px-6 pt-6 pr-16 font-serif text-2xl font-semibold">{title}</h2>}
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
