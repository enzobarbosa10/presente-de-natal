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
import { storageErrorMessage } from "@/lib/storage/errors";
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
  id: string;
  url: string;
  updated: boolean;
}

/** Meio-dia da data informada (evita que o fuso desloque o dia). */
function dateFromIso(iso: string): Date {
  const date = parseIsoDate(iso);
  return date ? new Date(date.year, date.month - 1, date.day, 12) : new Date(8.64e15);
}

/** Leva o foco ao primeiro campo com erro (os ids dos campos são as chaves de erro). */
function focusFirstError(keys: string[]) {
  requestAnimationFrame(() => {
    for (const key of keys) {
      const element = document.getElementById(key);
      if (element) {
        element.focus();
        element.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
    }
  });
}

interface EditorAppProps {
  /** Abre a edição de um presente já publicado. */
  presentId?: string | null;
  /** Começa um rascunho em branco (link "Nova árvore"). */
  fresh?: boolean;
}

export function EditorApp({ presentId = null, fresh = false }: EditorAppProps) {
  const router = useRouter();
  const editor = useDraftEditor(presentId, fresh);
  const { state, saveStatus, saveError, update, saveNow, reload, reset } = editor;

  // Etapas em que a pessoa já tentou avançar: só nelas os erros ficam visíveis.
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(new Set());
  // "Agora" usado nas validações de data, capturado em eventos (não durante o render).
  // Até a primeira validação, usamos o dia em que o editor foi aberto.
  const [validationNow, setValidationNow] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [published, setPublished] = useState<Published | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const draft = state.status === "ready" ? state.draft : null;

  // Depois do primeiro salvamento, tira ?novo=1 da URL: recarregar retoma este rascunho.
  useEffect(() => {
    if (fresh && saveStatus === "saved") router.replace("/criar");
  }, [fresh, saveStatus, router]);
  const step = draft?.editorStep ?? 0;

  // Move o foco para o título ao trocar de etapa (leitores de tela anunciam a nova etapa).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    if (!saved) {
      setNavigating(false);
      setActionError("Não conseguimos salvar o rascunho antes de abrir a prévia. Tente novamente.");
      return;
    }
    router.push("/criar/previa");
    // O Next mantém o editor montado (oculto) para o "voltar": ele precisa reaparecer utilizável.
    setNavigating(false);
  }

  async function handlePublish() {
    if (!draft || publishing) return;
    setActionError(null);
    const now = new Date();
    setValidationNow(now);
    setPublishing(true);
    try {
      // O servidor publica o rascunho gravado: as últimas alterações precisam estar salvas.
      if (!(await saveNow())) {
        setActionError("Não conseguimos salvar o rascunho antes de finalizar. Tente novamente.");
        return;
      }
      const { present, updated } = await publishDraft(draft, memoriesRepository, now);
      update((current) => ({ ...current, publishedPresentId: present.id }));
      setPublished({ id: present.id, url: new URL(`/presente/${present.id}`, window.location.origin).toString(), updated });
    } catch (error) {
      if (error instanceof PublishValidationError) {
        setRevealed((previous) => new Set(previous).add(error.step));
        setActionError(`Complete a etapa “${EDITOR_STEPS[error.step].title}” para finalizar.`);
      } else {
        setActionError(storageErrorMessage(error));
      }
    } finally {
      setPublishing(false);
    }
  }

  async function handleDelete() {
    try {
      await reset();
      setRevealed(new Set());
      setPublished(null);
      setConfirmDelete(false);
      if (presentId) router.replace("/criar");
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
          <SaveIndicator status={saveStatus} onRetry={() => void saveNow()} onReload={() => void reload()} />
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
            <p role="alert" className="mx-auto max-w-2xl px-4 pt-3 text-center text-sm text-berry-400 sm:px-6">
              {actionError}
            </p>
          ) : null}
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Button variant="ghost" className="px-3" onClick={() => goTo(step - 1)} disabled={step === 0 || busy}>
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
