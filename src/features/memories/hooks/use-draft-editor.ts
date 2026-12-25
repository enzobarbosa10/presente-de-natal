"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { memoriesRepository } from "../services";
import type { Draft } from "../types";
import { calendarDateFrom, toIsoDate } from "../utils/dates";
import { createEmptyDraft } from "../utils/draft";
import { createSaveQueue, type SaveQueue, type SaveStatus } from "../utils/save-queue";
import { StorageError, storageErrorMessage } from "@/lib/storage/errors";

export type { SaveStatus } from "../utils/save-queue";

export type DraftEditorState =
  | { status: "loading" }
  | { status: "fatal"; message: string }
  | { status: "ready"; draft: Draft; todayIso: string };

/** O que a URL pediu para abrir. Sem nada, retoma o rascunho não publicado mais recente. */
export interface DraftTarget {
  /** Rascunho de edição de um presente já publicado. */
  presentId: string | null;
  /** Um rascunho específico. */
  draftId: string | null;
  /** Começa em branco. */
  fresh: boolean;
}

export interface DraftEditor {
  state: DraftEditorState;
  /** O rascunho aberto já existe no servidor (e pode ser reaberto pelo id). */
  persisted: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  update: (updater: (draft: Draft) => Draft) => void;
  /** Grava agora. Devolve a revisão confirmada da versão mais recente, ou null se não gravou. */
  saveNow: () => Promise<number | null>;
  /** Registra o presente criado na publicação (o servidor já gravou: não há o que salvar). */
  markPublished: (draftId: string, presentId: string) => void;
  /** Conflito descoberto ao publicar: para de gravar até a pessoa recarregar. */
  markConflict: (draftId: string, error: unknown) => void;
  /** Descarta a versão desta aba e carrega a mais recente deste mesmo rascunho. */
  reload: () => Promise<void>;
  /** Exclui o rascunho (e suas fotos) e começa um novo. */
  reset: () => Promise<void>;
}

const AUTOSAVE_DELAY_MS = 800;
/** O navegador recusa `keepalive` acima de 64 KB somando as requisições em voo. */
const KEEPALIVE_MAX_BYTES = 30_000;

/** Visita ao editor (muda a cada navegação nova) e o que ela pediu para abrir. */
interface Visit {
  id: string;
  target: string;
}

type InternalState =
  | { status: "loading" }
  | { status: "fatal"; visit: Visit; message: string }
  | { status: "ready"; visit: Visit; draft: Draft; todayIso: string };

/**
 * Última gravação disparada ao sair do editor. Fica fora do componente porque o
 * Next pode descartar o editor oculto: o próximo a abrir espera essa gravação
 * terminar, para não carregar uma versão anterior a ela.
 */
let leavingSave: Promise<unknown> = Promise.resolve();

function targetKey({ presentId, draftId, fresh }: DraftTarget): string {
  if (presentId) return `presente:${presentId}`;
  if (draftId) return `rascunho:${draftId}`;
  return fresh ? "novo" : "recente";
}

function pointsTo(target: string, draft: Draft): boolean {
  return target === `rascunho:${draft.id}` || target === `presente:${draft.publishedPresentId}`;
}

function sendDraft(draft: Draft, revision: number) {
  const body = { ...draft, revision };
  // Com `keepalive`, a gravação sobrevive ao fechamento da aba; grande demais, seria recusada.
  const keepalive = new TextEncoder().encode(JSON.stringify(body)).length < KEEPALIVE_MAX_BYTES;
  return memoriesRepository.saveDraft(body, { keepalive });
}

function hasCode(error: unknown, code: StorageError["code"]): boolean {
  return error instanceof StorageError && error.code === code;
}

/**
 * Estado do rascunho com salvamento automático.
 *
 * Regras de negócio:
 * - Cada alteração agenda uma gravação (debounce) e o indicador só mostra
 *   "salvo" depois que a gravação realmente aconteceu.
 * - As gravações passam por uma fila (save-queue): uma por vez, comparando
 *   revisões. Se outra aba ou aparelho salvou antes, entramos em "conflito" e
 *   paramos de gravar, em vez de sobrescrever dados mais recentes.
 * - Alterações pendentes são gravadas na hora ao ocultar/fechar a aba e ao
 *   navegar para outra página do site.
 * - O Next mantém o editor oculto depois de sair dele e roda os efeitos de novo
 *   na volta. Voltando à mesma visita, o que está na tela continua: só trocamos
 *   pela versão do servidor se ela for mais nova e não houver nada por gravar.
 *   Uma visita nova abre o que a URL pede.
 *
 * `visitId` identifica a visita (`useRouter().bfcacheId`): muda em navegações
 * novas e se mantém no voltar/avançar do navegador.
 */
export function useDraftEditor(target: DraftTarget, visitId: string): DraftEditor {
  const [state, setState] = useState<InternalState>({ status: "loading" });
  const [persisted, setPersisted] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [queue] = useState<SaveQueue<Draft>>(() =>
    createSaveQueue<Draft>({
      send: sendDraft,
      isConflict: (error) => hasCode(error, "conflict"),
      onStatus: (status, error) => {
        setSaveStatus(status);
        setSaveError(error ? storageErrorMessage(error) : null);
        if (status === "saved") setPersisted(true);
        if (status === "idle") setPersisted(false);
      },
    }),
  );

  /** Visita cujo rascunho está aberto (espelho de `state.visit` para os efeitos). */
  const openedRef = useRef<Visit | null>(null);
  /** Muda a cada abertura, recarga ou exclusão: a resposta de uma anterior é ignorada. */
  const operationRef = useRef(0);
  const timerRef = useRef<number | undefined>(undefined);

  const { presentId, draftId, fresh } = target;
  const key = targetKey(target);

  // Até a visita atual abrir o rascunho dela, não mostramos (nem deixamos editar) o da anterior.
  const isCurrent =
    state.status !== "loading" &&
    state.visit.id === visitId &&
    (state.visit.target === key || (state.status === "ready" && pointsTo(key, state.draft)));
  const visible: DraftEditorState = isCurrent ? state : { status: "loading" };
  const openDraftId = visible.status === "ready" ? visible.draft.id : null;

  const show = useCallback((visit: Visit, draft: Draft) => {
    openedRef.current = visit;
    setState({ status: "ready", visit, draft, todayIso: toIsoDate(calendarDateFrom(new Date())) });
  }, []);

  // Abre o rascunho pedido pela URL, ou confere se o que já está aberto continua atual.
  useEffect(() => {
    const operation = ++operationRef.current;
    const isStale = () => operation !== operationRef.current;
    const visit: Visit = { id: visitId, target: key };

    const fail = (message: string) => {
      openedRef.current = null;
      setState({ status: "fatal", visit, message });
    };

    /** Volta à mesma visita: preserva o que está na tela e só busca versão mais nova. */
    const refresh = async (open: Draft) => {
      const revision = queue.revision;
      if (queue.unsaved || queue.status === "conflict" || revision === 0) return;
      try {
        const latest = await memoriesRepository.loadDraft({ draftId: open.id });
        // Se algo foi alterado durante a busca, a revisão decide na próxima gravação.
        if (isStale() || queue.unsaved || queue.revision !== revision) return;
        if (latest && latest.revision > revision) {
          queue.open(latest, latest.revision);
          show(visit, latest);
        }
      } catch (error) {
        // Sem rede, seguimos com o que já está na tela; excluído em outro lugar, avisamos.
        if (!isStale() && !queue.unsaved && hasCode(error, "not-found")) fail(storageErrorMessage(error));
      }
    };

    (async () => {
      await leavingSave;
      if (isStale()) return;
      if (queue.unsaved) await queue.flush();
      if (isStale()) return;

      const open = queue.value;
      const opened = openedRef.current;
      if (open && opened && opened.id === visitId && (opened.target === key || pointsTo(key, open))) {
        await refresh(open);
        return;
      }

      // Texto que não conseguimos gravar vale mais do que abrir outro rascunho por cima.
      // Se o servidor recusou os dados, insistir não resolve: só o mantemos se nada diferente foi pedido.
      if (open && opened && queue.unsaved && queue.status !== "conflict") {
        if (!hasCode(queue.error, "invalid") || key === "recente" || pointsTo(key, open)) {
          show(visit, open);
          return;
        }
      }

      try {
        const stored = fresh ? null : await memoriesRepository.loadDraft({ presentId, draftId });
        if (isStale()) return;
        const draft = stored ?? createEmptyDraft();
        queue.open(draft, stored ? stored.revision : 0);
        show(visit, draft);
      } catch (error) {
        if (!isStale()) fail(storageErrorMessage(error));
      }
    })();

    return () => {
      operationRef.current += 1;
    };
  }, [visitId, key, presentId, draftId, fresh, queue, show]);

  // Grava pendências ao sair: fechando ou ocultando a aba, ou navegando dentro do site.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") queue.flushOnExit();
    };
    window.addEventListener("pagehide", queue.flushOnExit);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", queue.flushOnExit);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(timerRef.current);
      if (queue.unsaved) leavingSave = queue.flush();
    };
  }, [queue]);

  const update = useCallback(
    (updater: (draft: Draft) => Draft) => {
      const current = queue.value;
      // Uma foto que termina de subir depois da troca de rascunho não pode cair no outro.
      if (!current || current.id !== openDraftId) return;
      const next = updater(current);
      queue.change(next);
      setState((previous) => (previous.status === "ready" ? { ...previous, draft: next } : previous));
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        if (queue.unsaved) void queue.flush();
      }, AUTOSAVE_DELAY_MS);
    },
    [queue, openDraftId],
  );

  const saveNow = useCallback(() => queue.flush(), [queue]);

  const markPublished = useCallback(
    (publishedDraftId: string, publishedPresentId: string) => {
      // A resposta pode chegar depois de a pessoa abrir outro rascunho.
      if (queue.value?.id !== publishedDraftId) return;
      const next = { ...queue.value, publishedPresentId };
      queue.sync(next);
      setState((previous) => (previous.status === "ready" ? { ...previous, draft: next } : previous));
    },
    [queue],
  );

  const markConflict = useCallback(
    (conflictedDraftId: string, error: unknown) => {
      if (queue.value?.id === conflictedDraftId) queue.markConflict(error);
    },
    [queue],
  );

  const reload = useCallback(async () => {
    const current = queue.value;
    const visit = openedRef.current;
    if (!current || !visit) return;
    const operation = ++operationRef.current;
    window.clearTimeout(timerRef.current);
    await queue.suspend();
    try {
      const latest = await memoriesRepository.loadDraft({ draftId: current.id });
      if (operation !== operationRef.current) return;
      const draft = latest ?? createEmptyDraft();
      queue.open(draft, draft.revision);
      show(visit, draft);
    } catch (error) {
      if (operation !== operationRef.current) return;
      if (hasCode(error, "not-found")) {
        // Excluído em outro lugar: não há versão mais recente para continuar.
        const draft = createEmptyDraft();
        queue.open(draft, 0);
        show(visit, draft);
        return;
      }
      queue.resume();
      setSaveError(storageErrorMessage(error));
    }
  }, [queue, show]);

  const reset = useCallback(async () => {
    const current = queue.value;
    const visit = openedRef.current;
    if (!current || !visit) return;
    operationRef.current += 1;
    window.clearTimeout(timerRef.current);
    // Uma gravação ainda em voo poderia recriar o rascunho depois de excluído.
    await queue.suspend();
    try {
      // O servidor apaga junto as fotos que nenhum presente publicado usa.
      await memoriesRepository.deleteDraft(current.id);
    } catch (error) {
      queue.resume();
      throw error;
    }
    // Enquanto excluía, a pessoa pode ter aberto outro rascunho: esse fica como está.
    if (queue.value?.id !== current.id) return;
    const draft = createEmptyDraft();
    queue.open(draft, 0);
    show(visit, draft);
  }, [queue, show]);

  return {
    state: visible,
    persisted,
    saveStatus,
    saveError,
    update,
    saveNow,
    markPublished,
    markConflict,
    reload,
    reset,
  };
}
