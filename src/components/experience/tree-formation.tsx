"use client";

import { useEffect, useRef, useState } from "react";
import { StarryField } from "@/components/tree/sky";
import { startWordTree, type TreeWords } from "@/components/tree/word-tree/word-tree-engine";

interface TreeFormationProps {
  creatorName: string;
  recipientName: string;
  /** A árvore terminou de se formar (ou a pessoa pulou): hora de acender a árvore de verdade. */
  onFormed: () => void;
  /** A tela terminou de sumir e pode ser desmontada. */
  onDone: () => void;
}

const FADE_MS = 700;

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/**
 * Transição entre a estrela da abertura e a árvore: uma árvore de Natal feita
 * de letras se monta na tela, como o Buquê de Palavras, e depois se dissolve
 * na árvore com os presentes. Um toque pula a animação.
 */
export function TreeFormation({ creatorName, recipientName, onFormed, onDone }: TreeFormationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skipRef = useRef<() => void>(() => {});
  const [fading, setFading] = useState(false);
  // Os callbacks podem mudar a cada render do pai; o motor só lê a versão atual.
  const callbacks = useRef({ onFormed, onDone });
  useEffect(() => {
    callbacks.current = { onFormed, onDone };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const couple = [firstName(recipientName), firstName(creatorName)].filter(Boolean).join(" & ");
    const words: TreeWords = {
      foliage: "feliz natal",
      garland: couple || "nós dois",
      ornament: "amor",
      star: "luz",
      trunk: "lar",
    };
    let doneTimer = 0;
    const tree = startWordTree(canvas, {
      words,
      onFormed: () => {
        setFading(true);
        callbacks.current.onFormed();
        doneTimer = window.setTimeout(() => callbacks.current.onDone(), FADE_MS);
      },
    });
    skipRef.current = tree.skip;
    return () => {
      tree.destroy();
      window.clearTimeout(doneTimer);
    };
  }, [creatorName, recipientName]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") skipRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className={`night-sky fixed inset-0 z-30 transition-opacity ease-out ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{ transitionDuration: `${FADE_MS}ms` }}
      onClick={() => skipRef.current()}
    >
      <StarryField count={46} />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Uma árvore de Natal se formando com letras coloridas."
      />
      <p className="absolute inset-x-0 bottom-6 text-center text-xs tracking-wide text-cream/55">
        Toque para pular
      </p>
    </div>
  );
}
