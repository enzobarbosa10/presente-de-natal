"use client";

import { useNow } from "@/features/memories/hooks/use-now";
import {
  calendarDateFrom,
  formatDuration,
  formatLongDate,
  getRelationshipDuration,
} from "@/features/memories/utils/dates";

interface RelationshipCounterProps {
  startDate: string;
  variant?: "cards" | "inline";
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/**
 * Contador do relacionamento, atualizado a cada segundo.
 * Anos, meses e dias seguem o calendário real (ver getRelationshipDuration);
 * horas, minutos e segundos contam a partir da meia-noite de hoje, assumindo
 * que a data de início também começou à meia-noite.
 */
export function RelationshipCounter({ startDate, variant = "cards" }: RelationshipCounterProps) {
  const now = useNow();
  const duration = now ? getRelationshipDuration(startDate, calendarDateFrom(now)) : null;

  if (variant === "inline") {
    return (
      <p className="text-sm text-sage" aria-live="off">
        {duration ? <>Juntos há {formatDuration(duration)}</> : <>Juntos desde {formatLongDate(startDate)}</>}
      </p>
    );
  }

  const units = [
    { label: duration?.years === 1 ? "ano" : "anos", value: duration?.years },
    { label: duration?.months === 1 ? "mês" : "meses", value: duration?.months },
    { label: duration?.days === 1 ? "dia" : "dias", value: duration?.days },
  ];

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs font-semibold tracking-[0.25em] text-gold-400/90 uppercase">Juntos há</p>
      <dl className="flex items-stretch gap-2.5 sm:gap-3" aria-label={duration ? `Juntos há ${formatDuration(duration)}` : undefined}>
        {units.map((unit) => (
          <div
            key={unit.label}
            className="card-surface flex min-w-19 flex-col-reverse items-center rounded-2xl px-3 py-2.5 sm:min-w-22"
          >
            {/* dt antes de dd no DOM (semântica correta); flex-col-reverse põe o número em cima. */}
            <dt className="mt-1 text-xs tracking-wide text-sage">{unit.label}</dt>
            <dd className="font-serif text-4xl leading-none font-semibold text-cream lining-nums tabular-nums">
              {unit.value ?? "–"}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-sage/90 tabular-nums" aria-hidden="true">
        {now && duration ? (
          <>
            e {pad(now.getHours())}h {pad(now.getMinutes())}min {pad(now.getSeconds())}s ·{" "}
            {duration.totalDays.toLocaleString("pt-BR")} dias de história
          </>
        ) : (
          <>desde {formatLongDate(startDate)}</>
        )}
      </p>
    </div>
  );
}
