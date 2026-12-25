/**
 * Fila de gravação com revisão otimista: no máximo uma rodada por vez.
 *
 * O servidor só aceita uma gravação que informe a revisão atual. Duas gravações
 * simultâneas da mesma aba usariam a mesma revisão, e a segunda pareceria um
 * conflito com "outra aba". A fila evita isso enviando sempre uma de cada vez.
 *
 * API (`createSaveQueue({ send, isConflict, onStatus })`):
 * - `open(value, revision)`: passa a cuidar de outro documento, já gravado naquela
 *   revisão (0 = nunca gravado). Respostas de envios anteriores são ignoradas.
 * - `change(value)`: registra uma alteração por gravar. Não envia nada sozinha.
 * - `sync(value)`: troca o valor sem marcar alteração (dado que veio do servidor).
 * - `flush()`: grava até a versão mais recente estar confirmada e devolve a
 *   revisão dela; `null` se falhou, se há conflito ou se a fila está suspensa.
 *   Alterações feitas durante o envio entram em nova rodada, com a revisão nova.
 *   Um documento nunca gravado (revisão 0) é gravado mesmo sem alterações.
 * - `flushOnExit()`: para `pagehide`; ver o limite abaixo.
 * - `suspend()`: não inicia novos envios e resolve quando o que está em voo
 *   terminar. Volta com `open` ou com `resume` (que grava o que ficou pendente).
 * - `markConflict(error)`: conflito descoberto por fora (ex.: ao publicar).
 * - `value`, `revision`, `status`, `error`, `unsaved`: situação atual.
 *
 * Em conflito a fila para de gravar até o próximo `open`.
 *
 * Limite da saída da página: com um envio em voo, não dá para esperar a resposta.
 * `flushOnExit` manda a versão nova na hora, apostando que o envio em voo será
 * aceito (revisão + 1). Se a rede inverter a ordem ou o envio em voo falhar, o
 * servidor recusa a aposta: caso a página continue viva, a fila regrava; caso
 * tenha fechado, perde-se o que foi digitado durante aquele último envio. E se
 * outra aba gravar no mesmo instante, a aposta pode passar por cima dela.
 */

export type SaveStatus = "idle" | "pending" | "saved" | "error" | "conflict";

export interface SaveQueueOptions<T> {
  /** Grava `value` esperando encontrar `revision` no servidor; devolve a revisão nova. */
  send: (value: T, revision: number) => Promise<{ revision: number }>;
  isConflict: (error: unknown) => boolean;
  /** Chamado a cada mudança de situação (o erro só existe em "error" e "conflict"). */
  onStatus?: (status: SaveStatus, error: unknown) => void;
}

export interface SaveQueue<T> {
  readonly value: T | null;
  readonly revision: number;
  readonly status: SaveStatus;
  readonly error: unknown;
  /** Há alterações sem confirmação do servidor (inclui as que estão em voo). */
  readonly unsaved: boolean;
  open: (value: T, revision: number) => void;
  change: (value: T) => void;
  sync: (value: T) => void;
  flush: () => Promise<number | null>;
  flushOnExit: () => void;
  suspend: () => Promise<void>;
  resume: () => void;
  markConflict: (error: unknown) => void;
}

type Outcome = { ok: true; revision: number } | { ok: false; error: unknown };

export function createSaveQueue<T>({ send, isConflict, onStatus }: SaveQueueOptions<T>): SaveQueue<T> {
  let value: T | null = null;
  let revision = 0;
  let status: SaveStatus = "idle";
  let error: unknown = null;
  let suspended = false;

  /** Muda a cada `open`: respostas de um documento anterior não valem para o atual. */
  let generation = 0;
  /** Contador de alterações; `saved` é a última confirmada e `sent`, a última enviada. */
  let version = 0;
  let saved = 0;
  let sent = 0;

  let running: Promise<number | null> | null = null;
  /** Envio antecipado de `flushOnExit`, resolvido junto com a rodada em voo. */
  let early: { version: number; outcome: Promise<Outcome> } | null = null;

  function setStatus(next: SaveStatus, nextError: unknown = null) {
    status = next;
    error = nextError;
    onStatus?.(next, nextError);
  }

  /** Inicia o envio de forma síncrona (exigência do `pagehide`) e nunca rejeita. */
  function attempt(expected: number): Promise<Outcome> {
    sent = version;
    const current = value as T;
    return new Promise<{ revision: number }>((resolve) => resolve(send(current, expected))).then(
      (result): Outcome => ({ ok: true, revision: result.revision }),
      (reason: unknown): Outcome => ({ ok: false, error: reason }),
    );
  }

  const needsSave = () => version !== saved || revision === 0;

  async function run(): Promise<number | null> {
    const current = generation;
    let result: number | null = null;
    while (true) {
      const sending = version;
      const outcome = await attempt(revision);
      if (current !== generation) return null;
      if (outcome.ok) {
        revision = outcome.revision;
        saved = sending;
      }

      let accepted = outcome.ok;
      if (early) {
        const extra = early;
        const extraOutcome = await extra.outcome;
        if (current !== generation) return null;
        early = null;
        // Recusada, a aposta não prova nada: a próxima rodada regrava pelo caminho normal.
        if (extraOutcome.ok) {
          revision = extraOutcome.revision;
          saved = extra.version;
          accepted = true;
        }
      }

      // `markConflict` pode ter sido chamado enquanto esperávamos.
      if (status === "conflict") break;
      if (!accepted && !outcome.ok) {
        setStatus(isConflict(outcome.error) ? "conflict" : "error", outcome.error);
        break;
      }
      if (!needsSave()) {
        setStatus("saved");
        result = revision;
        break;
      }
      if (suspended) break;
      setStatus("pending");
    }
    // No mesmo passo da última verificação: uma alteração posterior abre outra rodada.
    running = null;
    return result;
  }

  function flush(): Promise<number | null> {
    if (value === null || suspended || status === "conflict") return Promise.resolve(null);
    if (running) return running;
    if (!needsSave()) return Promise.resolve(revision);
    setStatus("pending");
    running = run();
    return running;
  }

  return {
    get value() {
      return value;
    },
    get revision() {
      return revision;
    },
    get status() {
      return status;
    },
    get error() {
      return error;
    },
    get unsaved() {
      return version !== saved;
    },

    open(next, nextRevision) {
      generation += 1;
      running = null;
      early = null;
      suspended = false;
      value = next;
      revision = nextRevision;
      saved = version;
      sent = version;
      setStatus(nextRevision > 0 ? "saved" : "idle");
    },

    change(next) {
      value = next;
      version += 1;
      if (status !== "conflict") setStatus("pending");
    },

    sync(next) {
      value = next;
    },

    flush,

    flushOnExit() {
      if (version === saved || suspended || status === "conflict") return;
      if (!running) void flush();
      else if (!early && sent !== version) {
        const exiting = version;
        early = { version: exiting, outcome: attempt(revision + 1) };
      }
    },

    async suspend() {
      suspended = true;
      await running;
    },

    resume() {
      suspended = false;
      if (version !== saved) void flush();
    },

    markConflict(reason) {
      setStatus("conflict", reason);
    },
  };
}
