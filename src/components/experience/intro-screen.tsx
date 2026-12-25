"use client";

import { useEffect, useRef } from "react";
import { StarShape } from "@/components/ui/star-shape";
import { Snow, StarryField } from "@/components/tree/sky";
import { RelationshipCounter } from "./relationship-counter";

interface IntroScreenProps {
  creatorName: string;
  recipientName: string;
  relationshipDate: string;
  leaving: boolean;
  /** Ao rever a abertura, o botão usado fica inerte: o foco vai para a estrela. */
  focusStar?: boolean;
  onLight: () => void;
}

/** Tela de abertura: céu noturno, nomes, contador e a estrela que acende a árvore. */
export function IntroScreen({ creatorName, recipientName, relationshipDate, leaving, focusStar = false, onLight }: IntroScreenProps) {
  const starRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusStar) starRef.current?.focus();
  }, [focusStar]);

  return (
    <section
      aria-labelledby="intro-title"
      // Enquanto some, a estrela não pode ser acionada de novo pelo teclado.
      inert={leaving}
      className={`night-sky fixed inset-0 z-40 flex flex-col overflow-y-auto transition-[opacity,transform] duration-700 ${
        leaving ? "pointer-events-none scale-105 opacity-0" : "opacity-100"
      }`}
    >
      <StarryField count={46} />
      <Snow count={14} className="opacity-70" />

      <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 px-6 py-14 text-center">
        <div className="animate-fade-up space-y-3">
          <p className="text-xs font-semibold tracking-[0.3em] text-gold-400 uppercase">
            Um presente para {recipientName}
          </p>
          <h1 id="intro-title" className="font-serif text-[2.6rem] leading-[1.05] font-semibold text-balance sm:text-6xl">
            <span className="break-words">{creatorName}</span> <span className="gold-text italic">&amp;</span>{" "}
            <span className="break-words">{recipientName}</span>
          </h1>
          <p className="mx-auto max-w-sm font-serif text-xl text-sage italic">
            Uma árvore cheia de histórias para vocês.
          </p>
        </div>

        <div className="animate-fade-up [animation-delay:200ms]">
          <RelationshipCounter startDate={relationshipDate} />
        </div>

        <div className="animate-fade-up flex flex-col items-center gap-3 [animation-delay:400ms]">
          <button
            ref={starRef}
            type="button"
            onClick={onLight}
            className="group relative grid size-28 place-items-center rounded-full"
            aria-describedby="intro-hint"
          >
            <span className="sr-only">Acender a árvore</span>
            <span
              aria-hidden="true"
              className="animate-glow absolute inset-0 rounded-full bg-[radial-gradient(closest-side,rgba(236,217,167,0.55),rgba(214,180,106,0.12)_60%,transparent)]"
            />
            <StarShape
              className="animate-float relative size-20 drop-shadow-[0_0_18px_rgba(236,217,167,0.65)] transition-transform duration-500 group-hover:scale-110 group-active:scale-95"
              gradientId="intro-star"
            />
          </button>
          <p id="intro-hint" className="text-sm font-medium tracking-wide text-cream/85">
            Toque na estrela para acender a árvore
          </p>
        </div>
      </div>
    </section>
  );
}
