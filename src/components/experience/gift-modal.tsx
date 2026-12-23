"use client";

import { Modal } from "@/components/ui/modal";
import { GiftTypeIcon } from "@/components/gift/gift-type-icon";
import { GIFT_TYPE_INFO } from "@/features/memories/constants";
import type { Gift } from "@/features/memories/types";

/** Conteúdo de um presente aberto: tipo, título e recado. */
export function GiftModal({ gift, onClose }: { gift: Gift | null; onClose: () => void }) {
  return (
    <Modal open={gift !== null} onClose={onClose} title={gift?.title ?? "Presente"} hideTitle size="sm">
      {gift ? (
        <div className="relative overflow-hidden px-6 pt-10 pb-8 text-center">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(214,180,106,0.25),transparent)]"
          />
          <span className="animate-pop relative mx-auto grid size-16 place-items-center rounded-full border border-gold-500/50 bg-pine-800 text-gold-400">
            <GiftTypeIcon type={gift.type} className="size-7" />
          </span>
          <p className="relative mt-4 text-xs font-semibold tracking-[0.25em] text-gold-400 uppercase">
            {GIFT_TYPE_INFO[gift.type].label}
          </p>
          <h2 className="relative mt-2 font-serif text-3xl leading-tight font-semibold break-words text-cream">
            {gift.title}
          </h2>
          <div className="relative mx-auto my-4 h-px w-16 bg-gold-500/50" aria-hidden="true" />
          <p className="relative text-base leading-relaxed break-words whitespace-pre-line text-sage">{gift.message}</p>
        </div>
      ) : null}
    </Modal>
  );
}
