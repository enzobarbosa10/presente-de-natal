// Caminhos das fotos no Blob: o id no caminho prova a quem a URL pertence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isImagePathFor, isUploadPath } from "@/features/memories/utils/image-paths";
import { imageId } from "./support/fixtures.mjs";

const ID = imageId(1);

test("caminho da própria imagem é aceito com ou sem barra, com ou sem sufixo", () => {
  for (const path of [`images/${ID}-full.webp`, `/images/${ID}-full.jpg`, `/images/${ID}-full-Ab12Cd.webp`]) {
    assert.equal(isImagePathFor(path, ID, "full"), true, path);
  }
  assert.equal(isImagePathFor(`images/${ID}-thumb-x9.webp`, ID, "thumb"), true);
});

test("outra imagem, outra variante ou caminho estranho são recusados", () => {
  for (const path of [
    `images/${imageId(2)}-full.webp`,
    `images/${ID}-thumb.webp`,
    `images/${ID}-full.png`,
    `images/${ID}-full.webp.html`,
    `images/${ID}-full-a-b.webp`,
    `images/x/${ID}-full.webp`,
    `outra/images/${ID}-full.webp`,
    `images/../images/${ID}-full.webp`,
    `//images/${ID}-full.webp`,
    `images/${ID}-full.webp\n`,
    "",
  ]) {
    assert.equal(isImagePathFor(path, ID, "full"), false, JSON.stringify(path));
  }
});

test("id com metacaracteres não casa com outras imagens", () => {
  assert.equal(isImagePathFor(`images/${ID}-full.webp`, ".{16}", "full"), false);
  assert.equal(isImagePathFor(`images/${ID}-full.webp`, "", "full"), false);
});

test("envio só no formato combinado, sem sufixo", () => {
  assert.equal(isUploadPath(`images/${ID}-full.webp`), true);
  assert.equal(isUploadPath(`/images/${ID}-thumb.jpg`), true);
  for (const path of [
    `images/${ID}-full-Ab12.webp`,
    `images/${ID}.webp`,
    `images/${ID}-grande.webp`,
    "images/curto-full.webp",
    `images/../${ID}-full.webp`,
    `docs/${ID}-full.webp`,
  ]) {
    assert.equal(isUploadPath(path), false, path);
  }
});
