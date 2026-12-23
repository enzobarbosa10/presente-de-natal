"use client";

import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { GiftBoxArt } from "@/components/gift/gift-box-art";
import { GIFT_TYPE_INFO } from "@/features/memories/constants";
import type { Gift } from "@/features/memories/types";

interface GiftShelfProps {
  gifts: readonly Gift[];
  openingId: string | null;
  openedIds: ReadonlySet<string>;
  onSelect: (gift: Gift) => void;
}

// Pequenas variações de escala deixam a pilha de presentes mais natural.
const SCALES = [1, 0.86, 1.06, 0.9, 0.98];

/** Presentes embaixo da árvore. A tampa sobe (data-opening) antes de o conteúdo aparecer. */
export function GiftShelf({ gifts, openingId, openedIds, onSelect }: GiftShelfProps) {
  return (
    <ul className="flex flex-wrap items-end justify-center gap-x-1.5 gap-y-3 sm:gap-x-3" aria-label="Presentes">
      {gifts.map((gift, index) => {
        const opened = openedIds.has(gift.id);
        const label = GIFT_TYPE_INFO[gift.type].label;
        return (
          <li
            key={gift.id}
            className="tree-reveal"
            style={{ "--delay": `${(1.7 + index * 0.12).toFixed(2)}s` } as CSSProperties}
          >
            <button
              type="button"
              onClick={() => onSelect(gift)}
              data-opening={openingId === gift.id}
              aria-label={`Abrir presente ${index + 1}: ${label}${opened ? " (já aberto)" : ""}`}
              className="group relative flex w-[clamp(3.6rem,17vw,5rem)] flex-col items-center rounded-xl pt-2"
            >
              <span
                className="block w-full transition-transform duration-300 group-hover:-translate-y-1 group-active:scale-95"
                style={{ transform: `scale(${SCALES[index % SCALES.length]})`, transformOrigin: "50% 100%" }}
              >
                <GiftBoxArt type={gift.type} className="w-full" />
              </span>
              <span className="mt-0.5 text-[0.7rem] font-semibold tracking-wide text-sage">{label}</span>
              {opened ? (
                <span
                  className="absolute top-0 right-0 grid size-5 place-items-center rounded-full bg-gold-500 text-pine-900"
                  aria-hidden="true"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
