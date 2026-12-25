"use client";

import { ArrowLeft, Eye, PencilLine, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { memoriesRepository } from "@/features/memories/services";
import type { Draft, PresentContent } from "@/features/memories/types";
import { StorageError, storageErrorMessage } from "@/lib/storage/errors";
import { GiftExperience } from "./gift-experience";

type State =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; message: string; notFound: boolean }
  | { status: "ready"; draft: Draft };

/** Preenche lacunas só na prévia, para que um rascunho incompleto ainda possa ser visualizado. */
function previewContent(draft: Draft): PresentContent {
  return {
    ...draft,
    creatorName: draft.creatorName.trim() || "Você",
    recipientName: draft.recipientName.trim() || "seu amor",
    letter: {
      message: draft.letter.message.trim() || "A carta ainda não foi escrita. Volte ao editor para escrevê-la.",
      signature: draft.letter.signature,
    },
    gifts: draft.gifts.filter((gift) => gift.title.trim() || gift.message.trim()),
  };
}

/**
 * Prévia do presente a partir do rascunho gravado. Usa o mesmo GiftExperience da
 * página pública; não publica nem altera o rascunho.
 */
export function DraftPreview({ draftId }: { draftId: string | null }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    memoriesRepository
      .loadDraft({ draftId })
      .then((draft) => {
        if (!cancelled) setState(draft ? { status: "ready", draft } : { status: "empty" });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const notFound = error instanceof StorageError && error.code === "not-found";
        setState({ status: "error", message: storageErrorMessage(error), notFound });
      });
    return () => {
      cancelled = true;
      // O Next guarda esta página oculta: na volta, não mostra a versão antiga enquanto busca a nova.
      setState({ status: "loading" });
    };
  }, [draftId]);

  if (state.status === "loading") return <LoadingScreen label="Montando a prévia…" />;

  if (state.status !== "ready") {
    const notFound = state.status === "error" && state.notFound;
    return (
      <StatusScreen
        title={state.status === "empty" ? "Nenhum rascunho encontrado" : "Não foi possível abrir a prévia"}
        icon={<TriangleAlert className="size-10" aria-hidden="true" />}
        actions={
          <ButtonLink href={draftId && !notFound ? `/criar?rascunho=${encodeURIComponent(draftId)}` : "/criar"}>
            Ir para o editor
          </ButtonLink>
        }
      >
        <p>
          {state.status === "empty"
            ? "Comece criando sua árvore. A prévia mostra exatamente o que a pessoa vai receber."
            : state.message}
        </p>
      </StatusScreen>
    );
  }

  const { id, publishedPresentId } = state.draft;
  const editorHref = publishedPresentId ? `/criar?presente=${publishedPresentId}` : `/criar?rascunho=${id}`;

  return (
    <GiftExperience
      content={previewContent(state.draft)}
      badge={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/40 bg-night/60 px-3 py-1.5 text-xs font-semibold text-gold-300">
          <Eye className="size-3.5" aria-hidden="true" /> Prévia
        </span>
      }
      toolbar={
        <ButtonLink href={editorHref} variant="secondary" size="sm">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span className="hidden min-[400px]:inline">Voltar ao</span> editor
        </ButtonLink>
      }
      footerNote={
        <p className="flex items-start gap-2.5 rounded-2xl border border-sage/15 bg-night/50 p-4 text-left text-xs leading-relaxed text-sage">
          <PencilLine className="mt-0.5 size-4 shrink-0 text-gold-400" aria-hidden="true" />
          <span>
            Esta é uma prévia do seu rascunho. Nada foi publicado: volte ao editor para ajustar ou finalizar o presente.
          </span>
        </p>
      }
    />
  );
}
