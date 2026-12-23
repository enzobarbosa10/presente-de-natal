// Testes das regras de calendário do contador de relacionamento.
// Executados com o runner nativo do Node (type stripping de TypeScript).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsClamped,
  formatDuration,
  getRelationshipDuration,
  parseIsoDate,
} from "../src/features/memories/utils/dates.ts";

const d = (year, month, day) => ({ year, month, day });

test("rejeita datas inexistentes ou mal formatadas", () => {
  assert.equal(parseIsoDate("2023-02-30"), null);
  assert.equal(parseIsoDate("2023-13-01"), null);
  assert.equal(parseIsoDate("23-01-01"), null);
  assert.equal(parseIsoDate(""), null);
  assert.deepEqual(parseIsoDate("2024-02-29"), d(2024, 2, 29));
  assert.equal(parseIsoDate("2023-02-29"), null);
});

test("datas futuras não geram contador", () => {
  assert.equal(getRelationshipDuration("2026-12-24", d(2026, 12, 23)), null);
});

test("mesmo dia = zero", () => {
  assert.deepEqual(getRelationshipDuration("2026-12-23", d(2026, 12, 23)), {
    years: 0,
    months: 0,
    days: 0,
    totalDays: 0,
  });
});

test("anos, meses e dias pelo calendário real", () => {
  assert.deepEqual(getRelationshipDuration("2021-02-14", d(2026, 12, 23)), {
    years: 5,
    months: 10,
    days: 9,
    totalDays: 2138,
  });
});

test("véspera do aniversário de namoro ainda não completa o mês", () => {
  const result = getRelationshipDuration("2025-03-15", d(2026, 3, 14));
  assert.equal(result.years, 0);
  assert.equal(result.months, 11);
  assert.equal(result.days, 27); // 15/fev → 14/mar (2026 não é bissexto)
});

test("início no dia 31 usa o último dia de meses curtos", () => {
  assert.deepEqual(addMonthsClamped(d(2024, 1, 31), 1), d(2024, 2, 29));
  const result = getRelationshipDuration("2025-01-31", d(2025, 2, 28));
  assert.equal(result.months, 1);
  assert.equal(result.days, 0);
});

test("29 de fevereiro em ano não bissexto", () => {
  const result = getRelationshipDuration("2024-02-29", d(2025, 2, 28));
  assert.equal(result.years, 1);
  assert.equal(result.months, 0);
  assert.equal(result.days, 0);
  assert.equal(result.totalDays, 365);
});

test("formatação em português com plural correto", () => {
  assert.equal(formatDuration({ years: 1, months: 0, days: 1, totalDays: 0 }), "1 ano e 1 dia");
  assert.equal(formatDuration({ years: 2, months: 3, days: 12, totalDays: 0 }), "2 anos, 3 meses e 12 dias");
  assert.equal(formatDuration({ years: 0, months: 0, days: 0, totalDays: 0 }), "0 dias");
  assert.equal(formatDuration({ years: 0, months: 1, days: 0, totalDays: 0 }), "1 mês");
});
