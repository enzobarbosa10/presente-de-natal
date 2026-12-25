// O plano é deduzido da quantidade de fotos e presentes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITS, PLANS, planFor } from "@/features/memories/constants";

const plan = (photos, gifts) => planFor({ photos: Array(photos).fill(0), gifts: Array(gifts).fill(0) }).id;

test("até os limites do básico, o plano é o básico", () => {
  assert.equal(plan(0, 0), "para-sempre");
  assert.equal(plan(6, 3), "para-sempre");
});

test("passar de um dos limites já leva ao completo", () => {
  assert.equal(plan(7, 1), "completo");
  assert.equal(plan(1, 4), "completo");
});

test("os limites gerais são os do plano completo", () => {
  const complete = PLANS.find((item) => item.id === "completo");
  assert.deepEqual([complete.photos, complete.gifts], [LIMITS.photosMax, LIMITS.giftsMax]);
});
