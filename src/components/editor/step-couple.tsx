import { TextField } from "@/components/ui/field";
import { LIMITS } from "@/features/memories/constants";
import { fieldIds } from "@/features/memories/schemas/validation";
import type { Draft, FieldErrors } from "@/features/memories/types";

interface StepCoupleProps {
  draft: Draft;
  errors: FieldErrors;
  todayIso: string;
  onChange: (patch: Partial<Pick<Draft, "creatorName" | "recipientName" | "relationshipDate">>) => void;
}

export function StepCouple({ draft, errors, todayIso, onChange }: StepCoupleProps) {
  return (
    <div className="space-y-6">
      <TextField
        id={fieldIds.creatorName}
        label="Seu nome"
        value={draft.creatorName}
        onChange={(creatorName) => onChange({ creatorName })}
        error={errors[fieldIds.creatorName]}
        placeholder="Como a pessoa te chama"
        autoComplete="given-name"
        maxLength={LIMITS.nameMax}
      />
      <TextField
        id={fieldIds.recipientName}
        label="Nome de quem vai receber"
        value={draft.recipientName}
        onChange={(recipientName) => onChange({ recipientName })}
        error={errors[fieldIds.recipientName]}
        placeholder="Pode ser um apelido carinhoso"
        autoComplete="off"
        maxLength={LIMITS.nameMax}
      />
      <TextField
        id={fieldIds.relationshipDate}
        label="Data em que começaram a namorar"
        type="date"
        value={draft.relationshipDate}
        onChange={(relationshipDate) => onChange({ relationshipDate })}
        error={errors[fieldIds.relationshipDate]}
        hint="Usamos esta data para o contador de tempo juntos."
        max={todayIso}
      />
    </div>
  );
}
