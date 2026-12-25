import { Plus } from "lucide-react";
import { GiftTypeIcon } from "@/components/gift/gift-type-icon";
import { TextArea, TextField } from "@/components/ui/field";
import { GIFT_TYPE_INFO, LIMITS } from "@/features/memories/constants";
import { fieldIds } from "@/features/memories/schemas/validation";
import { GIFT_TYPES, type Draft, type FieldErrors, type Gift } from "@/features/memories/types";
import { createGift, moveItem, withPositions } from "@/features/memories/utils/draft";
import { ItemControls, moveFocusIds, useItemFollow } from "./item-controls";

interface StepGiftsProps {
  gifts: readonly Gift[];
  errors: FieldErrors;
  update: (updater: (draft: Draft) => Draft) => void;
}

export function StepGifts({ gifts, errors, update }: StepGiftsProps) {
  const { message, follow } = useItemFollow();

  function patchGift(id: string, patch: Partial<Gift>) {
    update((draft) => ({
      ...draft,
      gifts: draft.gifts.map((gift) => (gift.id === id ? { ...gift, ...patch } : gift)),
    }));
  }

  function addGift() {
    const gift = createGift("bilhete");
    update((draft) =>
      draft.gifts.length >= LIMITS.giftsMax
        ? draft
        : { ...draft, gifts: [...draft.gifts, { ...gift, position: draft.gifts.length }] },
    );
    follow([`${gift.id}-item`], `Presente ${gifts.length + 1} adicionado.`);
  }

  function moveGift(gift: Gift, from: number, to: number) {
    update((draft) => ({ ...draft, gifts: moveItem(draft.gifts, from, to) }));
    follow(moveFocusIds(gift.id, from, to), `Presente movido para a posição ${to + 1} de ${gifts.length}.`);
  }

  function removeGift(gift: Gift, index: number) {
    update((draft) => ({ ...draft, gifts: withPositions(draft.gifts.filter((item) => item.id !== gift.id)) }));
    const neighbor = gifts[index + 1] ?? gifts[index - 1];
    follow([neighbor ? `${neighbor.id}-item` : fieldIds.gifts], `Presente ${index + 1} removido. Restam ${gifts.length - 1}.`);
  }

  return (
    <div className="space-y-5">
      <p role="status" className="sr-only">
        {message}
      </p>
      {gifts.length === 0 ? (
        <p className="rounded-2xl border border-sage/10 bg-night/30 p-5 text-center text-sm text-sage">
          Nenhum presente ainda. Adicione pelo menos um vale, bilhete, promessa ou pista.
        </p>
      ) : (
        <ol className="space-y-4">
          {gifts.map((gift, index) => {
            const info = GIFT_TYPE_INFO[gift.type];
            const label = `presente ${index + 1}`;
            return (
              <li key={gift.id} className="card-surface rounded-3xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <p
                    id={`${gift.id}-item`}
                    tabIndex={-1}
                    className="scroll-my-28 text-xs font-semibold tracking-[0.2em] text-gold-400 uppercase"
                  >
                    Presente {index + 1}
                  </p>
                  <ItemControls
                    itemId={gift.id}
                    index={index}
                    total={gifts.length}
                    itemLabel={label}
                    onMove={(to) => moveGift(gift, index, to)}
                    onRemove={() => removeGift(gift, index)}
                  />
                </div>

                <fieldset className="mt-3">
                  <legend className="text-sm font-semibold text-cream">Tipo</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GIFT_TYPES.map((type) => {
                      const checked = gift.type === type;
                      return (
                        <label
                          key={type}
                          className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-400 ${
                            checked
                              ? "border-gold-400 bg-gold-500/15 text-cream"
                              : "border-sage/20 text-sage hover:border-sage/40"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`gift-${gift.id}-type`}
                            value={type}
                            checked={checked}
                            onChange={() => patchGift(gift.id, { type })}
                            className="sr-only"
                          />
                          <GiftTypeIcon type={type} className={`size-4 ${checked ? "text-gold-400" : ""}`} />
                          {GIFT_TYPE_INFO[type].label}
                        </label>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-sage/80">{info.description}</p>
                </fieldset>

                <div className="mt-4 grid gap-4">
                  <TextField
                    id={fieldIds.giftTitle(gift.id)}
                    label="Título"
                    value={gift.title}
                    onChange={(title) => patchGift(gift.id, { title })}
                    error={errors[fieldIds.giftTitle(gift.id)]}
                    placeholder={info.titlePlaceholder}
                    maxLength={LIMITS.giftTitleMax}
                    showCounter
                  />
                  <TextArea
                    id={fieldIds.giftMessage(gift.id)}
                    label="Recado"
                    rows={3}
                    value={gift.message}
                    onChange={(message) => patchGift(gift.id, { message })}
                    error={errors[fieldIds.giftMessage(gift.id)]}
                    placeholder={info.messagePlaceholder}
                    maxLength={LIMITS.giftMessageMax}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {errors[fieldIds.gifts] ? (
        <p id={`${fieldIds.gifts}-error`} role="alert" className="text-sm text-berry-300">
          {errors[fieldIds.gifts]}
        </p>
      ) : null}

      <button
        id={fieldIds.gifts}
        type="button"
        onClick={addGift}
        disabled={gifts.length >= LIMITS.giftsMax}
        aria-describedby={errors[fieldIds.gifts] ? `${fieldIds.gifts}-error` : undefined}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sage/25 text-sm font-semibold text-sage transition-colors hover:border-gold-500/60 hover:text-cream disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus className="size-4" aria-hidden="true" />
        {gifts.length >= LIMITS.giftsMax
          ? `Limite de ${LIMITS.giftsMax} presentes atingido`
          : `Adicionar presente (${gifts.length} de ${LIMITS.giftsMax})`}
      </button>
    </div>
  );
}
