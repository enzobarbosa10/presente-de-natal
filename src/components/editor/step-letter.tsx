import { TextArea, TextField } from "@/components/ui/field";
import { LetterPaper } from "@/components/letter/letter-paper";
import { LIMITS } from "@/features/memories/constants";
import { fieldIds } from "@/features/memories/schemas/validation";
import type { Draft, FieldErrors, Letter } from "@/features/memories/types";

interface StepLetterProps {
  draft: Draft;
  errors: FieldErrors;
  onChange: (patch: Partial<Letter>) => void;
}

export function StepLetter({ draft, errors, onChange }: StepLetterProps) {
  return (
    <div className="space-y-6">
      <TextArea
        id={fieldIds.letterMessage}
        label="Texto da carta"
        rows={9}
        value={draft.letter.message}
        onChange={(message) => onChange({ message })}
        error={errors[fieldIds.letterMessage]}
        hint="Fale do que vocês viveram, do que sente e do que sonha para os próximos Natais."
        placeholder={`${draft.recipientName.trim() || "Meu amor"}, este ano…`}
        maxLength={LIMITS.letterMax}
        className="font-serif text-lg"
      />
      <TextField
        id={fieldIds.letterSignature}
        label="Assinatura"
        value={draft.letter.signature}
        onChange={(signature) => onChange({ signature })}
        error={errors[fieldIds.letterSignature]}
        placeholder={`Com todo o meu amor, ${draft.creatorName.trim() || "eu"}`}
        maxLength={LIMITS.signatureMax}
        showCounter
      />
      <section aria-labelledby="letter-preview-title" className="space-y-3">
        <h2 id="letter-preview-title" className="text-sm font-semibold text-cream">
          Prévia da carta
        </h2>
        <LetterPaper
          recipientName={draft.recipientName}
          message={draft.letter.message}
          signature={draft.letter.signature}
          emptyHint="Sua carta aparecerá aqui, como um papel guardado no envelope da estrela."
        />
      </section>
    </div>
  );
}
