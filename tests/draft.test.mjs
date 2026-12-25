// Operações do editor sobre o rascunho.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createEmptyDraft, initials, moveItem, withPositions } from "@/features/memories/utils/draft";

const items = () => ["a", "b", "c"].map((id, position) => ({ id, position }));
const order = (list) => list.map((item) => `${item.id}${item.position}`).join(" ");

test("moveItem reordena e recalcula as posições", () => {
  assert.equal(order(moveItem(items(), 0, 2)), "b0 c1 a2");
  assert.equal(order(moveItem(items(), 2, 0)), "c0 a1 b2");
  assert.equal(order(moveItem(items(), 1, 2)), "a0 c1 b2");
});

test("moveItem não altera a lista original", () => {
  const original = items();
  const moved = moveItem(original, 0, 1);
  assert.notEqual(moved, original);
  assert.equal(order(original), "a0 b1 c2");
});

test("moveItem ignora destinos fora da lista", () => {
  assert.equal(order(moveItem(items(), 0, -1)), "a0 b1 c2");
  assert.equal(order(moveItem(items(), 2, 3)), "a0 b1 c2");
  assert.equal(order(moveItem(items(), 1, 1)), "a0 b1 c2");
});

test("withPositions numera pela ordem da lista", () => {
  assert.equal(order(withPositions([{ id: "x", position: 7 }, { id: "y", position: 7 }])), "x0 y1");
});

test("initials usa o primeiro e o último nome", () => {
  assert.equal(initials("Ana Souza"), "AS");
  assert.equal(initials("  maria   clara de  lima "), "ML");
  assert.equal(initials("João"), "J");
  assert.equal(initials("érica"), "É");
  assert.equal(initials("   "), "♥");
});

test("rascunho novo começa sem gravação e com um presente em branco", () => {
  const draft = createEmptyDraft();
  assert.equal(draft.revision, 0);
  assert.equal(draft.publishedPresentId, null);
  assert.deepEqual(draft.photos, []);
  assert.equal(draft.gifts.length, 1);
});
