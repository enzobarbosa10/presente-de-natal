"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChristmasTree, type TreeOrnament } from "@/components/tree/christmas-tree";
import { PlaceholderArt } from "@/components/tree/placeholder-art";
import { Snow, StarryField } from "@/components/tree/sky";
import { planFor } from "@/features/memories/constants";
import { useImageUrls } from "@/features/memories/hooks/use-image-urls";
import type { Gift, PresentContent } from "@/features/memories/types";
import { GiftModal } from "./gift-modal";
import { GiftShelf } from "./gift-shelf";
import { IntroScreen } from "./intro-screen";
import { LetterModal } from "./letter-modal";
import { PhotoModal } from "./photo-modal";
import { RelationshipCounter } from "./relationship-counter";
import { TreeFormation } from "./tree-formation";

/** intro: tela da estrela · forming: árvore de letras se montando · lit: árvore acesa. */
type Phase = "intro" | "forming" | "lit";

interface GiftExperienceProps {
  content: PresentContent;
  /** Ações do topo: "Voltar ao editor" na prévia, "Compartilhar" no presente. */
  toolbar: ReactNode;
  /** Selo exibido no canto superior esquerdo (ex.: "Prévia"). */
  badge?: ReactNode;
  /** Observação no rodapé (ex.: limitação do armazenamento local). */
  footerNote?: ReactNode;
}

const LEAVE_MS = 650;
const OPEN_GIFT_MS = 550;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A experiência de quem recebe o presente.
 *
 * Este é o ÚNICO componente de apresentação: a prévia do editor e a página
 * pública /presente/[id] renderizam exatamente ele. A diferença entre os dois
 * contextos está só na origem dos dados e nas ações passadas por props.
 */
export function GiftExperience({ content, toolbar, badge, footerNote }: GiftExperienceProps) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [introLeaving, setIntroLeaving] = useState(false);
  const [replayed, setReplayed] = useState(false);
  const [showFormation, setShowFormation] = useState(false);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [openGift, setOpenGift] = useState<Gift | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openedIds, setOpenedIds] = useState<ReadonlySet<string>>(new Set());
  const [letterOpen, setLetterOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  const imageIds = useMemo(() => content.photos.map((photo) => photo.imageId), [content.photos]);
  const { urls, missing } = useImageUrls(imageIds, "thumb");

  const ornaments: TreeOrnament[] = content.photos.map((photo, index) => ({
    id: photo.id,
    label: photo.title.trim() || `foto ${index + 1}`,
    imageUrl: urls.get(photo.imageId),
    art: missing.has(photo.imageId) ? <PlaceholderArt variant="lights" /> : undefined,
  }));

  const lit = phase === "lit";
  // A árvore de letras na abertura é exclusiva do plano "Completo".
  const wordTreeIntro = planFor(content).id === "completo";

  // Depois de acender (e de o conteúdo deixar de ser inert), o foco vai para o
  // título da árvore, para leitores de tela e navegação por teclado.
  useEffect(() => {
    if (lit) headingRef.current?.focus({ preventScroll: true });
  }, [lit]);

  function later(callback: () => void, ms: number) {
    timers.current.push(window.setTimeout(callback, ms));
  }

  function lightTree() {
    window.scrollTo({ top: 0 });
    if (prefersReducedMotion()) {
      setPhase("lit");
      return;
    }
    if (!wordTreeIntro) {
      // Plano "Para Sempre": a abertura some e a árvore acende direto, sem a árvore de letras.
      setIntroLeaving(true);
      setPhase("lit");
      later(() => setIntroLeaving(false), LEAVE_MS);
      return;
    }
    // A abertura some enquanto a árvore de letras começa a se montar por baixo.
    setIntroLeaving(true);
    setShowFormation(true);
    setPhase("forming");
    later(() => setIntroLeaving(false), LEAVE_MS);
  }

  function replayIntro() {
    setShowFormation(false);
    setIntroLeaving(false);
    setReplayed(true);
    setPhase("intro");
  }

  function selectGift(gift: Gift) {
    if (openingId) return;
    const reveal = () => {
      setOpeningId(null);
      setOpenGift(gift);
      setOpenedIds((previous) => new Set(previous).add(gift.id));
    };
    if (prefersReducedMotion()) {
      reveal();
      return;
    }
    setOpeningId(gift.id);
    later(reveal, OPEN_GIFT_MS);
  }

  return (
    <div className="night-sky relative isolate min-h-dvh overflow-hidden">
      <StarryField count={34} />
      {lit ? <Snow count={26} /> : null}

      <div inert={!lit} className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-4 pb-10">
        <header className="flex w-full items-center justify-between gap-3 py-3">
          <div className="min-w-0">{badge}</div>
          <div className="flex shrink-0 items-center gap-2">{toolbar}</div>
        </header>

        <div className="mt-1 text-center">
          <p className="text-xs font-semibold tracking-[0.28em] text-gold-400 uppercase">
            Feliz Natal, {content.recipientName}
          </p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="mt-2 font-serif text-[2rem] leading-tight font-semibold break-words text-balance focus:outline-none sm:text-5xl"
          >
            {content.creatorName} <span className="gold-text italic">&amp;</span> {content.recipientName}
          </h1>
          <div className="mt-1">
            <RelationshipCounter startDate={content.relationshipDate} variant="inline" />
          </div>
        </div>

        <div
          className="relative mt-4"
          // A árvore inteira cabe na tela: limita a largura pela altura disponível.
          style={{ width: "min(100%, 30rem, max(17rem, calc((100dvh - 15rem) * 0.75)))" }}
        >
          <ChristmasTree
            ornaments={ornaments}
            lit={lit}
            onOrnamentSelect={setPhotoIndex}
            onStarSelect={() => setLetterOpen(true)}
            idPrefix="gift-tree"
          />
        </div>

        <div data-lit={lit} className="relative z-10 -mt-[4%] w-full">
          <GiftShelf gifts={content.gifts} openingId={openingId} openedIds={openedIds} onSelect={selectGift} />
        </div>

        <p
          className={`mt-6 max-w-md text-center text-sm leading-relaxed text-sage transition-opacity delay-[2200ms] duration-700 ${
            lit ? "opacity-100" : "opacity-0"
          }`}
        >
          Toque nas bolas para rever as lembranças, nos presentes para abri-los e na estrela para ler a carta.
        </p>

        <button
          type="button"
          onClick={replayIntro}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm text-sage/80 hover:bg-cream/5 hover:text-cream"
        >
          <RotateCcw className="size-4" aria-hidden="true" /> Ver a abertura de novo
        </button>

        {footerNote ? <div className="mt-6 w-full max-w-md">{footerNote}</div> : null}
      </div>

      {showFormation ? (
        <TreeFormation
          creatorName={content.creatorName}
          recipientName={content.recipientName}
          onFormed={() => setPhase("lit")}
          onDone={() => setShowFormation(false)}
        />
      ) : null}

      {phase === "intro" || introLeaving ? (
        <IntroScreen
          creatorName={content.creatorName}
          recipientName={content.recipientName}
          relationshipDate={content.relationshipDate}
          leaving={introLeaving}
          focusStar={replayed}
          onLight={lightTree}
        />
      ) : null}

      <PhotoModal
        photos={content.photos}
        index={photoIndex}
        onNavigate={setPhotoIndex}
        onClose={() => setPhotoIndex(null)}
        // Só a prévia do editor tem selo.
        preview={Boolean(badge)}
      />
      <GiftModal gift={openGift} onClose={() => setOpenGift(null)} />
      <LetterModal
        open={letterOpen}
        onClose={() => setLetterOpen(false)}
        letter={content.letter}
        recipientName={content.recipientName}
        creatorName={content.creatorName}
      />
    </div>
  );
}
