// Fila de gravação do editor: uma por vez, sempre com a revisão atual.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaveQueue } from "@/features/memories/utils/save-queue";

const CONFLICT = new Error("conflito");
const NETWORK = new Error("sem rede");

/** Fila ligada a um servidor manual: cada envio espera o teste responder. */
function setup() {
  const sends = [];
  const statuses = [];
  let inFlight = 0;
  const stats = { maxInFlight: 0 };
  const queue = createSaveQueue({
    send(value, revision) {
      stats.maxInFlight = Math.max(stats.maxInFlight, ++inFlight);
      return new Promise((resolve, reject) => {
        const finish = (settle) => (result) => {
          inFlight -= 1;
          settle(result);
        };
        sends.push({
          value,
          revision,
          accept: (next = revision + 1) => finish(resolve)({ revision: next }),
          refuse: finish(reject),
        });
      });
    },
    isConflict: (error) => error === CONFLICT,
    onStatus: (status) => statuses.push(status),
  });
  return { queue, sends, statuses, stats };
}

/** Deixa as promessas já resolvidas seguirem. */
const settle = () => new Promise((resolve) => setImmediate(resolve));
const sent = (sends) => sends.map(({ value, revision }) => [value, revision]);

test("alterar não envia nada; gravar envia a versão mais recente", async () => {
  const { queue, sends, statuses } = setup();
  queue.open("a", 3);
  queue.change("b");
  queue.change("c");
  assert.equal(sends.length, 0);
  assert.equal(queue.unsaved, true);

  const saved = queue.flush();
  assert.deepEqual(sent(sends), [["c", 3]]);
  assert.equal(statuses.at(-1), "pending");
  sends[0].accept();
  assert.equal(await saved, 4);
  assert.equal(queue.unsaved, false);
  assert.equal(queue.status, "saved");
});

test("sem alterações não há envio; rascunho novo é gravado mesmo assim", async () => {
  const { queue, sends } = setup();
  assert.equal(await queue.flush(), null);
  queue.open("a", 3);
  assert.equal(await queue.flush(), 3);
  assert.equal(sends.length, 0);

  queue.open("novo", 0);
  const saved = queue.flush();
  assert.deepEqual(sent(sends), [["novo", 0]]);
  sends[0].accept();
  assert.equal(await saved, 1);
});

test("gravações simultâneas não se sobrepõem", async () => {
  const { queue, sends, stats } = setup();
  queue.open("a", 1);
  queue.change("b");
  const results = [queue.flush(), queue.flush(), queue.flush()];
  assert.equal(sends.length, 1);
  sends[0].accept();
  assert.deepEqual(await Promise.all(results), [2, 2, 2]);
  assert.equal(stats.maxInFlight, 1);
});

test("mudança em voo entra em nova rodada, com a revisão nova", async () => {
  const { queue, sends, statuses, stats } = setup();
  queue.open("a", 1);
  queue.change("b");
  const first = queue.flush();
  queue.change("c");
  const second = queue.flush();
  sends[0].accept();
  await settle();
  // Ainda falta "c": não pode aparecer como salvo.
  assert.equal(statuses.at(-1), "pending");
  assert.deepEqual(sent(sends), [["b", 1], ["c", 2]]);
  sends[1].accept();
  assert.deepEqual(await Promise.all([first, second]), [3, 3]);
  assert.equal(stats.maxInFlight, 1);
});

test("vale a revisão que o servidor devolveu", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  const saved = queue.flush();
  sends[0].accept(9);
  assert.equal(await saved, 9);
  queue.change("c");
  queue.flush();
  assert.equal(sends[1].revision, 9);
});

test("falha de rede preserva a alteração e permite tentar de novo", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  const failed = queue.flush();
  sends[0].refuse(NETWORK);
  assert.equal(await failed, null);
  assert.equal(queue.status, "error");
  assert.equal(queue.error, NETWORK);
  assert.equal(queue.unsaved, true);

  const retry = queue.flush();
  assert.deepEqual(sent(sends)[1], ["b", 1]);
  sends[1].accept();
  assert.equal(await retry, 2);
  assert.equal(queue.error, null);
});

test("erro síncrono do envio também vira falha, sem travar a fila", async () => {
  let broken = true;
  const queue = createSaveQueue({
    send(_value, revision) {
      if (broken) throw NETWORK;
      return Promise.resolve({ revision: revision + 1 });
    },
    isConflict: () => false,
  });
  queue.open("a", 1);
  queue.change("b");
  assert.equal(await queue.flush(), null);
  broken = false;
  assert.equal(await queue.flush(), 2);
});

test("conflito para as gravações até abrir de novo", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  const saved = queue.flush();
  sends[0].refuse(CONFLICT);
  assert.equal(await saved, null);
  assert.equal(queue.status, "conflict");

  queue.change("c");
  assert.equal(queue.status, "conflict");
  assert.equal(await queue.flush(), null);
  queue.flushOnExit();
  assert.equal(sends.length, 1);

  queue.open("do servidor", 5);
  queue.change("d");
  queue.flush();
  assert.deepEqual(sent(sends)[1], ["d", 5]);
});

test("conflito descoberto ao publicar também para a fila, mesmo com envio em voo", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  const saved = queue.flush();
  queue.change("c");
  queue.markConflict(CONFLICT);
  sends[0].accept();
  assert.equal(await saved, null);
  assert.equal(queue.status, "conflict");
  assert.equal(sends.length, 1);
});

test("abrir outro rascunho invalida a resposta do anterior", async () => {
  const { queue, sends } = setup();
  queue.open("antigo", 1);
  queue.change("antigo 2");
  const old = queue.flush();
  queue.open("outro", 7);
  sends[0].accept();
  assert.equal(await old, null);
  assert.equal(queue.revision, 7);
  assert.equal(queue.value, "outro");
  assert.equal(queue.unsaved, false);
});

test("resposta atrasada do anterior não atrapalha a gravação do novo", async () => {
  const { queue, sends } = setup();
  queue.open("antigo", 1);
  queue.change("antigo 2");
  const old = queue.flush();
  queue.open("outro", 7);
  queue.change("outro 2");
  const current = queue.flush();
  sends[0].refuse(CONFLICT);
  await old;
  await settle();
  assert.equal(queue.status, "pending");
  assert.equal(queue.flush(), current);
  assert.equal(sends.length, 2);
  sends[1].accept();
  assert.equal(await current, 8);
});

test("sync troca o valor sem pedir gravação", async () => {
  const { queue, sends } = setup();
  queue.open("a", 2);
  queue.sync("a publicado");
  assert.equal(queue.value, "a publicado");
  assert.equal(await queue.flush(), 2);
  assert.equal(sends.length, 0);
});

test("suspender espera o envio em voo e segura os próximos até retomar", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  queue.flush();
  queue.change("c");
  let suspended = false;
  const suspending = queue.suspend().then(() => (suspended = true));
  await settle();
  assert.equal(suspended, false);
  sends[0].accept();
  await suspending;
  assert.equal(await queue.flush(), null);
  assert.equal(sends.length, 1);

  queue.resume();
  assert.deepEqual(sent(sends)[1], ["c", 2]);
});

test("ao sair, a alteração pendente é enviada na hora", () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.flushOnExit();
  assert.equal(sends.length, 0);
  queue.change("b");
  queue.flushOnExit();
  assert.deepEqual(sent(sends), [["b", 1]]);
  // pagehide e visibilitychange disparam juntos: não pode enviar em dobro.
  queue.flushOnExit();
  assert.equal(sends.length, 1);
});

test("ao sair com envio em voo, aposta na revisão seguinte; aceita, encerra", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  const saved = queue.flush();
  queue.change("c");
  queue.flushOnExit();
  queue.flushOnExit();
  assert.deepEqual(sent(sends), [["b", 1], ["c", 2]]);
  sends[0].accept();
  sends[1].accept();
  assert.equal(await saved, 3);
  assert.equal(queue.unsaved, false);
});

test("aposta recusada não vira conflito: a fila regrava a versão nova", async () => {
  const { queue, sends } = setup();
  queue.open("a", 1);
  queue.change("b");
  const saved = queue.flush();
  queue.change("c");
  queue.flushOnExit();
  // A rede inverteu a ordem: a aposta chegou antes e foi recusada.
  sends[1].refuse(CONFLICT);
  sends[0].accept();
  await settle();
  assert.deepEqual(sent(sends)[2], ["c", 2]);
  sends[2].accept();
  assert.equal(await saved, 3);
  assert.equal(queue.status, "saved");
});
