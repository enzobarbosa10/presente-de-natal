"use client";

import { CircleAlert, Eye, Pencil } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { GiftTypeIcon } from "@/components/gift/gift-type-icon";
import { BlobImage } from "@/components/ui/blob-image";
import { Button } from "@/components/ui/button";
import { EDITOR_STEPS, GIFT_TYPE_INFO, planFor } from "@/features/memories/constants";
import { useImageUrls } from "@/features/memories/hooks/use-image-urls";
import type { Draft } from "@/features/memories/types";
import { formatLongDate } from "@/features/memories/utils/dates";

interface StepReviewProps {
  draft: Draft;
  pendingSteps: readonly number[];
  onEdit: (step: number) => void;
  onPreview: () => void;
  previewBusy: boolean;
}

function Section({ title, step, onEdit, children }: { title: string; step: number; onEdit: (step: number) => void; children: ReactNode }) {
  return (
    <section className="card-surface rounded-3xl p-5" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold text-cream">{title}</h2>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-gold-400 hover:bg-gold-500/10"
          aria-label={`Editar ${title.toLowerCase()}`}
        >
          <Pencil className="size-3.5" aria-hidden="true" /> Editar
        </button>
      </div>
      <div className="mt-3 text-sm text-sage">{children}</div>
    </section>
  );
}

export function StepReview({ draft, pendingSteps, onEdit, onPreview, previewBusy }: StepReviewProps) {
  const imageIds = useMemo(() => draft.photos.map((photo) => photo.imageId), [draft.photos]);
  const { urls } = useImageUrls(imageIds, "thumb");
  const plan = planFor(draft);
  const letter = draft.letter.message.trim();

  return (
    <div className="space-y-5">
      {pendingSteps.length > 0 ? (
        <div className="rounded-2xl border border-gold-500/40 bg-gold-500/10 p-4 text-sm">
          <p role="alert" className="flex items-center gap-2 font-semibold text-cream">
            <CircleAlert className="size-4 text-gold-400" aria-hidden="true" /> Faltam alguns detalhes antes de finalizar
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {pendingSteps.map((step) => (
              <li key={step}>
                <button
                  type="button"
                  onClick={() => onEdit(step)}
                  className="min-h-11 rounded-full border border-gold-500/40 px-3 text-xs font-semibold text-gold-300 hover:bg-gold-500/10"
                >
                  Completar “{EDITOR_STEPS[step].title}”
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-2 rounded-3xl border border-gold-500/25 bg-[radial-gradient(80%_120%_at_50%_0%,rgba(214,180,106,0.15),transparent)] p-5 text-center">
        <p className="font-serif text-2xl text-cream">Quer sentir a surpresa antes?</p>
        <p className="max-w-sm text-sm text-sage">
          Veja a experiência completa, da estrela à carta, exatamente como ela/ele vai receber. Nada é publicado.
        </p>
        <Button variant="secondary" className="mt-2 w-full max-w-xs px-4 text-sm whitespace-nowrap" onClick={onPreview} disabled={previewBusy}>
          <Eye className="size-4" aria-hidden="true" /> Ver como ela/ele vai receber
        </Button>
      </div>

      <Section title="O casal" step={0} onEdit={onEdit}>
        <p className="font-serif text-2xl text-cream">
          {draft.creatorName.trim() || "—"} <span className="text-gold-400 italic">&amp;</span>{" "}
          {draft.recipientName.trim() || "—"}
        </p>
        <p className="mt-1">
          {draft.relationshipDate ? `Juntos desde ${formatLongDate(draft.relationshipDate)}` : "Data não informada"}
        </p>
      </Section>

      <Section title={`Fotografias (${draft.photos.length})`} step={1} onEdit={onEdit}>
        {draft.photos.length === 0 ? (
          <p>Nenhuma foto adicionada.</p>
        ) : (
          <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {draft.photos.map((photo, index) => {
              const url = urls.get(photo.imageId);
              return (
                <li key={photo.id} className="flex flex-col items-center gap-1">
                  <span className="block aspect-square w-full overflow-hidden rounded-full bg-pine-800 ring-2 ring-gold-500/60">
                    {/* O nome da foto já está escrito logo abaixo. */}
                    {url ? <BlobImage src={url} alt="" className="size-full object-cover" /> : null}
                  </span>
                  <span className="w-full truncate text-center text-[0.7rem]">{photo.title || `Foto ${index + 1}`}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title={`Presentes (${draft.gifts.length})`} step={2} onEdit={onEdit}>
        {draft.gifts.length === 0 ? (
          <p>Nenhum presente adicionado.</p>
        ) : (
          <ul className="space-y-2">
            {draft.gifts.map((gift) => (
              <li key={gift.id} className="flex items-start gap-3">
                <GiftTypeIcon type={gift.type} className="mt-0.5 size-4 shrink-0 text-gold-400" />
                <span className="min-w-0">
                  <span className="font-semibold text-cream">{GIFT_TYPE_INFO[gift.type].label}:</span>{" "}
                  <span className="break-words">{gift.title.trim() || "sem título"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Carta da estrela" step={3} onEdit={onEdit}>
        {letter ? (
          <>
            <p className="font-serif text-lg leading-relaxed break-words text-cream/90 italic">
              “{letter.length > 220 ? `${letter.slice(0, 220).trimEnd()}…` : letter}”
            </p>
            <p className="mt-2 text-right font-serif text-cream">{draft.letter.signature}</p>
          </>
        ) : (
          <p>A carta ainda não foi escrita.</p>
        )}
      </Section>

      <p className="text-center text-xs text-sage/80">
        Com {draft.photos.length} foto(s) e {draft.gifts.length} presente(s), este presente corresponde ao plano{" "}
        <strong className="text-cream">{plan.name}</strong> ({plan.price}).{" "}
        {plan.id === "completo"
          ? "Inclui a abertura com a árvore de palavras se formando."
          : "A abertura com a árvore de palavras se formando é exclusiva do plano Completo."}{" "}
        Valor apenas demonstrativo: nenhuma
        cobrança é feita nesta versão.
      </p>
    </div>
  );
}
