"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { Envelope } from "@/components/letter/envelope";
import { LetterPaper } from "@/components/letter/letter-paper";
import { initials } from "@/features/memories/utils/draft";
import type { Letter } from "@/features/memories/types";

interface LetterModalProps {
  open: boolean;
  onClose: () => void;
  letter: Letter;
  recipientName: string;
  creatorName: string;
}

type Stage = "sealed" | "opening" | "reading";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Carta da estrela: o envelope fechado com selo aparece primeiro; ao tocar,
 * a aba abre, a carta sobe e então o texto completo é revelado.
 */
export function LetterModal({ open, onClose, letter, recipientName, creatorName }: LetterModalProps) {
  const [stage, setStage] = useState<Stage>("sealed");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function close() {
    window.clearTimeout(timer.current);
    setStage("sealed");
    onClose();
  }

  function openEnvelope() {
    if (prefersReducedMotion()) {
      setStage("reading");
      return;
    }
    setStage("opening");
    timer.current = window.setTimeout(() => setStage("reading"), 1500);
  }

  return (
    <Modal open={open} onClose={close} title={`Carta para ${recipientName}`} hideTitle size="md" tone="bare">
      {stage === "reading" ? (
        <div className="animate-fade-up p-1">
          <LetterPaper recipientName={recipientName} message={letter.message} signature={letter.signature} />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 px-4 pt-16 pb-6">
          <p
            className={`text-center font-serif text-2xl text-cream italic transition-opacity duration-300 ${
              stage === "opening" ? "opacity-0" : "opacity-100"
            }`}
          >
            Uma carta guardada na estrela, para {recipientName}
          </p>
          <button
            type="button"
            onClick={openEnvelope}
            disabled={stage === "opening"}
            className="w-full max-w-xs rounded-xl disabled:cursor-default"
            aria-label="Abrir o envelope"
          >
            <Envelope open={stage === "opening"} sealText={initials(creatorName)} />
          </button>
          <p className="text-sm text-sage" aria-live="polite">
            {stage === "opening" ? "Abrindo…" : "Toque no selo para abrir"}
          </p>
        </div>
      )}
    </Modal>
  );
}
