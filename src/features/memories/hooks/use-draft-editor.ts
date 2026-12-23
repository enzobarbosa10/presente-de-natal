"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { memoriesRepository } from "../services";
import type { Draft } from "../types";
import { calendarDateFrom, toIsoDate } from "../utils/dates";
import { createEmptyDraft } from "../utils/draft";
import { StorageError, storageErrorMessage } from "@/lib/storage/errors";

export type SaveStatus = "idle" | "pending" | "saved" | "error" | "conflict";

export type DraftEditorState =
  | { status: "loading" }
  | { status: "fatal"; message: string }
  | { status: "ready"; draft: Draft; todayIso: string };

export interface DraftEditor {
  state: DraftEditorState;
  saveStatus: SaveStatus;
  saveError: string | null;
  update: (updater: (draft: Draft) => Draft) => void;
  /** Grava imediatamente (antes de abrir a prévia ou publicar). */
  saveNow: () => Promise<boolean>;
  /** Descarta a versão desta aba e carrega a mais recente do armazenamento. */
  reload: () => Promise<void>;
  /** Exclui o rascunho (e suas fotos) e começa um novo. */
  reset: () => Promise<void>;
}

const AUTOSAVE_DELAY_MS = 800;

/**
 * Estado do rascunho com salvamento automático.
 *
 * Regras de negócio:
 * - Cada alteração agenda uma gravação (debounce) e o indicador só mostra
 *   "salvo" depois que a gravação realmente aconteceu.
 * - A gravação compara revisões: se outra aba ou aparelho salvou antes,
 *   entramos em "conflito" e paramos de gravar, em vez de sobrescrever dados
 *   mais recentes.
 * - Ao ocultar/fechar a aba, alterações pendentes são enviadas na hora
 *   (`keepalive` mantém a requisição viva mesmo com a página fechando).
 *
 * `presentId` abre o rascunho de edição de um presente já publicado; `fresh`
 * começa um rascunho em branco em vez de retomar o mais recente.
 */
export function useDraftEditor(presentId: string | null = null, fresh = false): DraftEditor {
  const [state, setState] = useState<DraftEditorState>({ status: "loading" });
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  const draftRef = useRef<Draft | null>(null);
  const dirtyRef = useRef(false);
  const statusRef = useRef<SaveStatus>("idle");
  /** Revisão confirmada no armazenamento (a que esperamos encontrar ao gravar). */
  const revisionRef = useRef(0);

  const draft = state.status === "ready" ? state.draft : null;

  useEffect(() => {
    draftRef.current = draft;
    dirtyRef.current = dirty;
    statusRef.current = saveStatus;
  });

  const persist = useCallback(async (keepalive = false): Promise<boolean> => {
    const current = draftRef.current;
    if (!current) return false;
    try {
      const { revision } = await memoriesRepository.saveDraft(
        { ...current, revision: revisionRef.current },
        { keepalive },
      );
      revisionRef.current = revision;
      // Só marca como salvo se nada mudou durante a gravação.
      if (draftRef.current === current) {
        dirtyRef.current = false;
        setDirty(false);
        setSaveStatus("saved");
      }
      setSaveError(null);
      return true;
    } catch (error) {
      const conflict = error instanceof StorageError && error.code === "conflict";
      setSaveStatus(conflict ? "conflict" : "error");
      setSaveError(storageErrorMessage(error));
      return false;
    }
  }, []);

  // Carregamento inicial.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = fresh && !presentId ? null : await memoriesRepository.loadDraft(presentId);
        const loaded = stored ?? createEmptyDraft();
        if (cancelled) return;
        revisionRef.current = stored ? stored.revision : 0;
        setState({ status: "ready", draft: loaded, todayIso: toIsoDate(calendarDateFrom(new Date())) });
        setSaveStatus(stored ? "saved" : "idle");
      } catch (error) {
        if (!cancelled && draftRef.current === null) {
          setState({ status: "fatal", message: storageErrorMessage(error) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // `fresh` só vale na abertura: depois do primeiro salvamento a URL deixa de tê-lo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presentId]);

  // Autosave com debounce. Em conflito, para de gravar até a pessoa recarregar.
  useEffect(() => {
    if (!dirty || !draft || saveStatus === "conflict") return;
    const timer = window.setTimeout(() => void persist(), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, dirty, saveStatus, persist]);

  // Grava pendências ao sair da página.
  useEffect(() => {
    const flush = () => {
      if (dirtyRef.current && statusRef.current !== "conflict") void persist(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [persist]);

  const update = useCallback((updater: (draft: Draft) => Draft) => {
    setState((previous) => (previous.status === "ready" ? { ...previous, draft: updater(previous.draft) } : previous));
    dirtyRef.current = true;
    setDirty(true);
    setSaveStatus((status) => (status === "conflict" ? status : "pending"));
  }, []);

  const saveNow = useCallback(async () => {
    if (statusRef.current === "conflict") return false;
    if (!dirtyRef.current && statusRef.current !== "error" && statusRef.current !== "idle") return true;
    return persist();
  }, [persist]);

  const reload = useCallback(async () => {
    try {
      const latest = (await memoriesRepository.loadDraft(presentId)) ?? createEmptyDraft();
      revisionRef.current = latest.revision;
      dirtyRef.current = false;
      setDirty(false);
      setState((previous) =>
        previous.status === "ready" ? { ...previous, draft: latest } : previous,
      );
      setSaveStatus("saved");
      setSaveError(null);
    } catch (error) {
      setSaveStatus("error");
      setSaveError(storageErrorMessage(error));
    }
  }, [presentId]);

  const reset = useCallback(async () => {
    const current = draftRef.current;
    // O servidor apaga junto as fotos que nenhum presente publicado usa.
    if (current) await memoriesRepository.deleteDraft(current.id);
    revisionRef.current = 0;
    dirtyRef.current = false;
    setDirty(false);
    setState((previous) => (previous.status === "ready" ? { ...previous, draft: createEmptyDraft() } : previous));
    setSaveStatus("idle");
    setSaveError(null);
  }, []);

  return { state, saveStatus, saveError, update, saveNow, reload, reset };
}
