// Ids públicos: formato aceito na URL e geração aleatória.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createId, isValidPresentId } from "@/features/memories/utils/ids";

test("ids gerados têm o tamanho pedido e são aceitos na URL", () => {
  for (const length of [6, 10, 12, 16, 32]) {
    const id = createId(length);
    assert.equal(id.length, length);
    assert.ok(isValidPresentId(id), id);
  }
  assert.equal(createId().length, 12);
});

test("ids não usam caracteres ambíguos e não se repetem", () => {
  const ids = Array.from({ length: 2000 }, () => createId());
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(ids.join(""), /[0O1lI]/);
});

test("ids fora do formato são recusados", () => {
  for (const id of ["", "abc12", "a".repeat(33), "abc-1234", "../segredo", "abc 1234", "abcdef\n", "ábcdefgh"]) {
    assert.equal(isValidPresentId(id), false, JSON.stringify(id));
  }
});
