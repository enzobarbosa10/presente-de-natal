// Registro e exclusão de fotos no servidor.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { assertCanUploadImages, assertImagesOwned, deleteUnreferencedImages, getImages, registerImage } from "@/server/images";
import { OWNER_LIMITS } from "@/server/limits";
import { deletedUrls } from "./support/blob.mjs";
import { imageId, OWNER } from "./support/fixtures.mjs";
import { answer, executed, queries } from "./support/neon.mjs";
import { assertScopedTo, assertUntouched, rejectsWith, resetServer } from "./support/server.mjs";

const STORE = "https://lojateste.public.blob.vercel-storage.com";
const ID = imageId(1);
const urlOf = (id, variant) => `${STORE}/images/${id}-${variant}-Ab12Cd.webp`;
const image = (change = {}) => ({
  id: ID,
  fullUrl: urlOf(ID, "full"),
  thumbUrl: urlOf(ID, "thumb"),
  width: 1200,
  height: 800,
  ...change,
});
const rowOf = (change = {}) => ({
  id: ID,
  owner_id: OWNER,
  full_url: urlOf(ID, "full"),
  thumb_url: urlOf(ID, "thumb"),
  width: 1200,
  height: 800,
  ...change,
});

beforeEach(async () => {
  await resetServer();
  answer("select", "images", (query) => (query.text.includes("count(") ? [{ total: 0 }] : undefined));
});

test("registra a imagem em nome da pessoa logada", async () => {
  answer("insert", "images", [{ id: ID }]);
  assert.deepEqual(await registerImage(OWNER, image()), image());
  assertScopedTo(OWNER, executed("insert", "images")[0]);
});

test("URL com o id de outra imagem é recusada", async () => {
  for (const change of [
    { fullUrl: urlOf(imageId(2), "full") },
    { thumbUrl: urlOf(imageId(2), "thumb") },
    { fullUrl: urlOf(ID, "thumb") },
  ]) {
    await rejectsWith("invalid", registerImage(OWNER, image(change)));
  }
  assertUntouched();
});

test("URL fora do nosso store é recusada", async () => {
  const path = `/images/${ID}-full.webp`;
  for (const fullUrl of [
    `https://outraloja.public.blob.vercel-storage.com${path}`,
    `https://lojateste.public.blob.vercel-storage.com.golpe.com${path}`,
    `https://lojateste.golpe.com${path}`,
    `http://lojateste.public.blob.vercel-storage.com${path}`,
    `https://lojateste.public.blob.vercel-storage.com:8443${path}`,
    `https://alguem@lojateste.public.blob.vercel-storage.com${path}`,
    path,
    "javascript:alert(1)",
    null,
  ]) {
    await rejectsWith("invalid", registerImage(OWNER, image({ fullUrl })));
  }
  assertUntouched();
});

test("id e dimensões fora do formato são recusados", async () => {
  for (const change of [{ id: "curto" }, { id: 1 }, { width: 0 }, { height: -1 }, { width: NaN }, { height: "800" }, { width: 99999 }]) {
    await rejectsWith("invalid", registerImage(OWNER, image(change)));
  }
  await rejectsWith("invalid", registerImage(OWNER, null));
  assertUntouched();
});

test("repetir o mesmo registro devolve a imagem em vez de erro", async () => {
  answer("select", "images", (query) => (query.text.includes("count(") ? undefined : [rowOf()]));
  assert.deepEqual(await registerImage(OWNER, image()), image());
});

test("a repetição idêntica é aceita mesmo com o teto atingido", async () => {
  answer("select", "images", (query) => (query.text.includes("count(") ? [{ total: OWNER_LIMITS.images }] : [rowOf()]));
  assert.deepEqual(await registerImage(OWNER, image()), image());
});

test("id já usado por outra pessoa ou com outra URL é conflito", async () => {
  for (const change of [{ owner_id: "user_outra" }, { full_url: `${STORE}/images/${ID}-full-Zz99.webp` }]) {
    answer("select", "images", (query) => (query.text.includes("count(") ? undefined : [rowOf(change)]));
    await rejectsWith("conflict", registerImage(OWNER, image()));
  }
  assertUntouched();
});

test("registros simultâneos do mesmo envio terminam bem", async () => {
  // O insert não grava nada porque a outra tentativa chegou antes.
  answer("select", "images", (query) =>
    query.text.includes("count(") ? undefined : executed("insert", "images").length > 0 ? [rowOf()] : [],
  );
  assert.deepEqual(await registerImage(OWNER, image()), image());
});

test("teto de fotos: a última cabe, a seguinte é recusada", async () => {
  answer("select", "images", (query) => (query.text.includes("count(") ? [{ total: OWNER_LIMITS.images - 1 }] : undefined));
  await assertCanUploadImages(OWNER);
  assertScopedTo(OWNER, queries[0]);

  answer("select", "images", (query) => (query.text.includes("count(") ? [{ total: OWNER_LIMITS.images }] : undefined));
  const error = await rejectsWith("invalid", assertCanUploadImages(OWNER));
  assert.match(error.message, new RegExp(String(OWNER_LIMITS.images)));
  await rejectsWith("invalid", registerImage(OWNER, image()));
  assertUntouched();
});

test("getImages ignora ids inválidos e repetidos", async () => {
  assert.deepEqual(await getImages(["x", "", "../../etc"]), {});
  assert.equal(queries.length, 0);

  answer("select", "images", [rowOf()]);
  assert.deepEqual(await getImages([ID, ID, "x"]), { [ID]: image() });
  assert.deepEqual(queries[0].params[0], [ID]);
});

test("assertImagesOwned exige que todas sejam da pessoa", async () => {
  answer("select", "images", [{ total: 1 }]);
  await assertImagesOwned(OWNER, [ID, ID]);
  await rejectsWith("invalid", assertImagesOwned(OWNER, [ID, imageId(2)]));
  for (const query of queries) assertScopedTo(OWNER, query);
});

test("exclusão apaga do Blob só o que saiu do banco", async () => {
  answer("delete", "images", [rowOf()]);
  assert.equal(await deleteUnreferencedImages(OWNER, [ID, imageId(2), "inválido"]), 1);
  const [query] = executed("delete", "images");
  assertScopedTo(OWNER, query);
  assert.deepEqual(query.params.find(Array.isArray), [ID, imageId(2)]);
  assert.deepEqual(deletedUrls, [urlOf(ID, "full"), urlOf(ID, "thumb")]);
});

test("exclusão sem ids válidos ou sem linhas não toca no Blob", async () => {
  assert.equal(await deleteUnreferencedImages(OWNER, ["inválido"]), 0);
  assert.equal(queries.length, 0);
  assert.equal(await deleteUnreferencedImages(OWNER, [ID]), 0);
  assert.deepEqual(deletedUrls, []);
});
