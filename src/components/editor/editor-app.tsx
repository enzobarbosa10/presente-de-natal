"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Modal } from "@/components/ui/modal";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { EDITOR_STEPS } from "@/features/memories/constants";
import { useDraftEditor } from "@/features/memories/hooks/use-draft-editor";
import { hasErrors, validateByStep } from "@/features/memories/schemas/validation";
import { memoriesRepository, publishDraft, PublishValidationError } from "@/features/memories/services";
import type { Draft } from "@/features/memories/types";
import { parseIsoDate } from "@/features/memories/utils/dates";
import { StorageError, storageErrorMessage } from "@/lib/storage/errors";
import { SaveIndicator } from "./save-indicator";
import { StepCouple } from "./step-couple";
import { StepGifts } from "./step-gifts";
import { StepLetter } from "./step-letter";
import { StepPhotos } from "./step-photos";
import { StepProgress } from "./step-progress";
import { StepReview } from "./step-review";
import { PublishSuccess } from "./publish-success";

const LAST_STEP = EDITOR_STEPS.length - 1;

interface Published {
  /** Visita em que o presente foi finalizado: abrir o editor de novo não volta à tela de sucesso. */
  visitId: string;
  id: string;
  url: string;
  updated: boolean;
}

/** Meio-dia da data informada (evita que o fuso desloque o dia). */
function dateFromIso(iso: string): Date {
  const date = parseIsoDate(iso);
  return date ? new Date(date.year, date.month - 1, date.day, 12) : new Date(8.64e15);
}

/** O CSS não alcança rolagens feitas por JS: respeitamos aqui o movimento reduzido. */
function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/** Leva o foco ao primeiro campo com erro (os ids dos campos são as chaves de erro). */
function focusFirstError(keys: string[]) {
  requestAnimationFrame(() => {
    for (const key of keys) {
      const element = document.getElementById(key);
      if (element) {
        element.focus();
        element.scrollIntoView({ block: "center", behavior: scrollBehavior() });
        return;
      }
    }
  });
}

interface EditorAppProps {
  /** Abre a edição de um presente já publicado. */
  presentId?: string | null;
  /** Abre um rascunho específico da própria pessoa. */
  draftId?: string | null;
  /** Começa um rascunho em branco (link "Nova árvore"). */
  fresh?: boolean;
}

export function EditorApp({ presentId = null, draftId = null, fresh = false }: EditorAppProps) {
  const router = useRouter();
  const visitId = router.bfcacheId;
  const editor = useDraftEditor({ presentId, draftId, fresh }, visitId);
  const { state, persisted, saveStatus, saveError, update, saveNow, markPublished, markConflict, reload, reset } = editor;

  // Etapas em que a pessoa já tentou avançar: só nelas os erros ficam visíveis.
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  // "Agora" usado nas validações de data, capturado em eventos (não durante o render).
  // Até a primeira validação, usamos o dia em que o editor foi aberto.
  const [validationNow, setValidationNow] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastPublished, setPublished] = useState<Published | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  // Trava síncrona: dois cliques seguidos chegam antes de `publishing` renderizar.
  const publishingRef = useRef(false);

  const draft = state.status === "ready" ? state.draft : null;
  const published = lastPublished?.visitId === visitId ? lastPublished : null;

  // Outro rascunho aberto: avisos e telas do anterior não valem para ele.
  const currentDraftId = draft?.id ?? null;
  const [shownDraftId, setShownDraftId] = useState(currentDraftId);
  if (currentDraftId && currentDraftId !== shownDraftId) {
    setShownDraftId(currentDraftId);
    setRevealed(new Set());
    setValidationNow(null);
    setActionError(null);
    setPublished(null);
    setConfirmDelete(false);
  }

  // A URL aponta sempre para o que está aberto, para recarregar cair no mesmo lugar.
  // `history.replaceState` (e não `router.replace`) porque só o endereço muda: não há
  // nova navegação, e a tela de sucesso e o que foi digitado continuam como estão.
  const publishedPresentId = draft?.publishedPresentId ?? null;
  useEffect(() => {
    if (!currentDraftId || window.location.pathname !== "/criar") return;
    const { search } = window.location;
    let next = search;
    if (publishedPresentId) next = `?presente=${publishedPresentId}`;
    else if (persisted) next = `?rascunho=${currentDraftId}`;
    // Rascunho excluído: o que está na tela é um novo, em branco.
    else if (/[?&](presente|rascunho)=/.test(search)) next = "?novo=1";
    if (next !== search) window.history.replaceState(null, "", `/criar${next}`);
  }, [currentDraftId, publishedPresentId, persisted]);

  const step = draft?.editorStep ?? 0;

  // Move o foco para o título ao trocar de etapa (leitores de tela anunciam a nova etapa).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
    const target = published ? document.getElementById("publish-title") : headingRef.current;
    target?.focus({ preventScroll: true });
  }, [step, published]);

  // Avisa antes de sair enquanto fotos são processadas ou se a última gravação falhou.
  useEffect(() => {
    if (!busy && saveStatus !== "error") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy, saveStatus]);

  if (state.status === "loading") return <LoadingScreen label="Abrindo seu rascunho…" />;
  if (state.status === "fatal" || !draft) {
    return (
      <StatusScreen
        title="Não foi possível abrir o editor"
        icon={<TriangleAlert className="size-10" aria-hidden="true" />}
        actions={<ButtonLink href="/">Voltar ao início</ButtonLink>}
      >
        <p>{state.status === "fatal" ? state.message : "Erro inesperado."}</p>
      </StatusScreen>
    );
  }

  const stepErrors = validateByStep(draft, validationNow ?? dateFromIso(state.todayIso));
  const visibleErrors = revealed.has(step) ? stepErrors[step] : {};
  const firstInvalid = stepErrors.findIndex(hasErrors);
  const maxReachable = firstInvalid === -1 ? LAST_STEP : Math.max(firstInvalid, step);
  // A revisão não tem campos próprios: nunca aparece como "concluída" no progresso.
  const completed = stepErrors.map((errors, index) => index < LAST_STEP && !hasErrors(errors));
  const pendingSteps = stepErrors.flatMap((errors, index) => (hasErrors(errors) ? [index] : []));
  const meta = EDITOR_STEPS[step];

  function goTo(target: number) {
    // Mudar de etapa grava o rascunho, o que mudaria a revisão no meio da publicação.
    if (publishingRef.current) return;
    setActionError(null);
    update((current: Draft) => ({ ...current, editorStep: Math.min(LAST_STEP, Math.max(0, target)) }));
  }

  /** Valida a etapa atual com a data de agora; retorna true se estiver tudo certo. */
  function validateCurrent(): boolean {
    if (!draft) return false;
    const now = new Date();
    setValidationNow(now);
    const errors = validateByStep(draft, now)[step];
    if (!hasErrors(errors)) return true;
    setRevealed((previous) => new Set(previous).add(step));
    focusFirstError(Object.keys(errors));
    return false;
  }

  function handleContinue() {
    if (validateCurrent()) goTo(step + 1);
  }

  async function handlePreview() {
    setNavigating(true);
    const saved = await saveNow();
    if (saved === null || !draft) {
      setNavigating(false);
      setActionError("O rascunho não foi salvo, então a prévia não abriu. Veja o aviso no topo da página.");
      return;
    }
    router.push(`/criar/previa?rascunho=${draft.id}`);
    // O Next mantém o editor montado (oculto) para o "voltar": ele precisa reaparecer utilizável.
    setNavigating(false);
  }

  async function handlePublish() {
    if (!draft || publishingRef.current) return;
    publishingRef.current = true;
    setActionError(null);
    const now = new Date();
    setValidationNow(now);
    setPublishing(true);
    try {
      // O servidor publica o rascunho gravado: as últimas alterações precisam estar salvas.
      const revision = await saveNow();
      if (revision === null) {
        setActionError("O rascunho não foi salvo, então nada foi publicado. Veja o aviso no topo da página.");
        return;
      }
      const { present, updated } = await publishDraft(draft, memoriesRepository, now, revision);
      markPublished(draft.id, present.id);
      setPublished({
        visitId,
        id: present.id,
        url: new URL(`/presente/${present.id}`, window.location.origin).toString(),
        updated,
      });
    } catch (error) {
      if (error instanceof PublishValidationError) {
        setRevealed((previous) => new Set(previous).add(error.step));
        setActionError(`Complete a etapa “${EDITOR_STEPS[error.step].title}” para finalizar.`);
      } else if (error instanceof StorageError && error.code === "conflict") {
        markConflict(draft.id, error);
        setActionError(
          "Nada foi publicado: este rascunho mudou em outra aba ou aparelho. Toque em Recarregar no topo, confira e finalize de novo.",
        );
      } else {
        setActionError(storageErrorMessage(error));
      }
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  }

  async function handleReload() {
    setActionError(null);
    await reload();
  }

  async function handleDelete() {
    try {
      await reset();
      setConfirmDelete(false);
    } catch (error) {
      setConfirmDelete(false);
      setActionError(storageErrorMessage(error));
    }
  }

  return (
    <div className="night-sky min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-cream/5 bg-night/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Logo />
          <SaveIndicator status={saveStatus} onRetry={() => void saveNow()} onReload={() => void handleReload()} />
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6 pb-36 sm:px-6">
        {published ? (
          <PublishSuccess
            presentId={published.id}
            url={published.url}
            recipientName={draft.recipientName.trim()}
            updated={published.updated}
            onContinueEditing={() => setPublished(null)}
          />
        ) : (
          <>
            <StepProgress
              current={step}
              maxReachable={maxReachable}
              completed={completed}
              onSelect={(target) => {
                if (target <= maxReachable) goTo(target);
              }}
            />

            <div className="mt-8 mb-6">
              <p className="text-xs font-semibold tracking-[0.25em] text-gold-400 uppercase">
                Etapa {step + 1} de {EDITOR_STEPS.length}
              </p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="mt-2 font-serif text-4xl leading-tight font-semibold focus:outline-none"
              >
                {meta.title}
              </h1>
              <p className="mt-2 text-sage">{meta.description}</p>
            </div>

            {saveStatus === "conflict" || saveStatus === "error" ? (
              <p role="alert" className="mb-5 rounded-2xl border border-berry-400/40 bg-berry-500/10 p-4 text-sm text-cream">
                {saveError}
              </p>
            ) : null}

            {step === 0 ? (
              <StepCouple
                draft={draft}
                errors={visibleErrors}
                todayIso={state.todayIso}
                onChange={(patch) => update((current) => ({ ...current, ...patch }))}
              />
            ) : null}
            {step === 1 ? (
              <StepPhotos photos={draft.photos} errors={visibleErrors} update={update} onBusyChange={setBusy} />
            ) : null}
            {step === 2 ? <StepGifts gifts={draft.gifts} errors={visibleErrors} update={update} /> : null}
            {step === 3 ? (
              <StepLetter
                draft={draft}
                errors={visibleErrors}
                onChange={(patch) => update((current) => ({ ...current, letter: { ...current.letter, ...patch } }))}
              />
            ) : null}
            {step === 4 ? (
              <StepReview
                draft={draft}
                pendingSteps={pendingSteps}
                onEdit={goTo}
                onPreview={() => void handlePreview()}
                previewBusy={navigating}
              />
            ) : null}

            <div className="mt-10 flex justify-center">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden="true" /> Excluir rascunho
              </Button>
            </div>
          </>
        )}
      </main>

      {published ? null : (
        <nav
          aria-label="Navegação do editor"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-cream/5 bg-night/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        >
          {actionError ? (
            <p role="alert" className="mx-auto max-w-2xl px-4 pt-3 text-center text-sm text-berry-300 sm:px-6">
              {actionError}
            </p>
          ) : null}
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Button variant="ghost" className="px-3" onClick={() => goTo(step - 1)} disabled={step === 0 || busy || publishing}>
              <ArrowLeft className="size-4" aria-hidden="true" /> Voltar
            </Button>
            {step < LAST_STEP ? (
              <Button className="px-5 whitespace-nowrap" onClick={handleContinue} disabled={busy}>
                {busy ? "Processando fotos…" : "Continuar"} <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button className="px-5 whitespace-nowrap" onClick={() => void handlePublish()} disabled={publishing || busy}>
                {publishing ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="size-4" aria-hidden="true" />
                )}
                {draft.publishedPresentId ? "Atualizar presente" : "Finalizar presente"}
              </Button>
            )}
          </div>
        </nav>
      )}

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Excluir rascunho?" size="sm">
        <div className="space-y-5 px-6 pt-2 pb-6">
          <p className="text-sm text-sage">
            Os textos e as fotos deste rascunho serão apagados. Presentes já finalizados continuam disponíveis pelo
            link, do jeito que foram publicados.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => void handleDelete()}>
              <Trash2 className="size-4" aria-hidden="true" /> Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
