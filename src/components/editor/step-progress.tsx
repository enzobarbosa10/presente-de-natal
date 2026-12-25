import { Check } from "lucide-react";
import { EDITOR_STEPS } from "@/features/memories/constants";

interface StepProgressProps {
  current: number;
  /** Etapas até este índice podem ser acessadas diretamente. */
  maxReachable: number;
  completed: readonly boolean[];
  onSelect: (step: number) => void;
}

/** Barra de progresso com as cinco etapas; etapas já liberadas são clicáveis. */
export function StepProgress({ current, maxReachable, completed, onSelect }: StepProgressProps) {
  const percent = (current / (EDITOR_STEPS.length - 1)) * 100;
  return (
    <nav aria-label="Etapas do presente">
      <div className="relative mx-4 h-1 rounded-full bg-cream/10 sm:mx-6">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold-600 to-gold-400 transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ol className="relative -mt-[1.1rem] grid grid-cols-5">
        {EDITOR_STEPS.map((step, index) => {
          const isCurrent = index === current;
          const isDone = completed[index] && !isCurrent;
          const reachable = index <= maxReachable;
          return (
            <li key={step.key} className="flex justify-center">
              <button
                type="button"
                onClick={() => onSelect(index)}
                disabled={!reachable}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Etapa ${index + 1}: ${step.title}${isDone ? " (concluída)" : ""}`}
                className="group flex min-h-11 flex-col items-center gap-1.5 rounded-lg px-1 disabled:cursor-not-allowed"
              >
                <span
                  className={`grid size-8 place-items-center rounded-full border text-xs font-bold transition-colors ${
                    isCurrent
                      ? "border-gold-400 bg-gold-500 text-pine-900 shadow-[0_0_0_4px_rgba(214,180,106,0.18)]"
                      : isDone
                        ? "border-gold-500/60 bg-pine-800 text-gold-400"
                        : reachable
                          ? "border-sage/30 bg-night text-sage group-hover:border-gold-500/60"
                          : "border-sage/15 bg-night text-sage/40"
                  }`}
                >
                  {isDone ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : index + 1}
                </span>
                <span
                  className={`hidden text-[0.7rem] leading-tight font-semibold sm:block ${
                    isCurrent ? "text-cream" : "text-sage/80"
                  }`}
                >
                  {step.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
