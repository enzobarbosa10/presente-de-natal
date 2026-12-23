/**
 * Utilitários de data de calendário.
 *
 * Trabalhamos com datas "puras" (ano, mês, dia) em vez de objetos Date com
 * horário, para que fuso horário e horário de verão não alterem o resultado.
 * Este arquivo não tem dependências para poder ser testado diretamente no Node.
 */

export interface CalendarDate {
  year: number;
  /** 1 a 12 */
  month: number;
  day: number;
}

export interface RelationshipDuration {
  years: number;
  months: number;
  days: number;
  totalDays: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function daysInMonth(year: number, month: number): number {
  // Dia 0 do mês seguinte = último dia do mês desejado.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Converte "AAAA-MM-DD" em data de calendário, rejeitando datas inexistentes (ex.: 2023-02-30). */
export function parseIsoDate(value: string): CalendarDate | null {
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function toIsoDate(date: CalendarDate): string {
  const y = String(date.year).padStart(4, "0");
  const m = String(date.month).padStart(2, "0");
  const d = String(date.day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Data de calendário local (do dispositivo) correspondente a um instante. */
export function calendarDateFrom(instant: Date): CalendarDate {
  return {
    year: instant.getFullYear(),
    month: instant.getMonth() + 1,
    day: instant.getDate(),
  };
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function toDayNumber(date: CalendarDate): number {
  return Math.round(Date.UTC(date.year, date.month - 1, date.day) / 86_400_000);
}

/**
 * Soma meses mantendo o dia quando possível. Quando o mês de destino é mais
 * curto, usa o último dia dele (31/jan + 1 mês = 28 ou 29/fev).
 */
export function addMonthsClamped(date: CalendarDate, months: number): CalendarDate {
  const zeroBased = date.month - 1 + months;
  const year = date.year + Math.floor(zeroBased / 12);
  const month = (((zeroBased % 12) + 12) % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

/**
 * Tempo de relacionamento em anos, meses e dias pelo calendário real.
 *
 * Estratégia: encontra o maior número de meses completos cujo "aniversário"
 * não ultrapassa a data atual e conta os dias restantes a partir dele. Assim
 * evitamos aproximações como "30 dias = 1 mês".
 * Retorna null para datas inválidas ou futuras.
 */
export function getRelationshipDuration(
  startIso: string,
  today: CalendarDate,
): RelationshipDuration | null {
  const start = parseIsoDate(startIso);
  if (!start || compareDates(start, today) > 0) return null;

  let totalMonths = (today.year - start.year) * 12 + (today.month - start.month);
  if (compareDates(addMonthsClamped(start, totalMonths), today) > 0) totalMonths -= 1;

  const anchor = addMonthsClamped(start, totalMonths);
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days: toDayNumber(today) - toDayNumber(anchor),
    totalDays: toDayNumber(today) - toDayNumber(start),
  };
}

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "14 de fevereiro de 2021" — formatação fixa, idêntica no servidor e no navegador. */
export function formatLongDate(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return "";
  return `${date.day} de ${MONTH_NAMES[date.month - 1]} de ${date.year}`;
}

function plural(value: number, singular: string, pluralForm: string): string {
  return `${value} ${value === 1 ? singular : pluralForm}`;
}

/** "2 anos, 3 meses e 1 dia" omitindo as partes zeradas. */
export function formatDuration(duration: RelationshipDuration): string {
  const parts: string[] = [];
  if (duration.years > 0) parts.push(plural(duration.years, "ano", "anos"));
  if (duration.months > 0) parts.push(plural(duration.months, "mês", "meses"));
  if (duration.days > 0 || parts.length === 0) parts.push(plural(duration.days, "dia", "dias"));
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}
