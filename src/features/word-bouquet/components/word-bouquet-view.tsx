"use client";

import { Circle, Download, ImageDown, Pause, Play, RotateCcw, Share2, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DEFAULT_REFERENCE_SRC } from "../constants";
import { CanvasRecorder, getRecordingSupport, type RecordingFormat } from "../engine/recorder";
import { BouquetRenderer, type RendererState } from "../engine/renderer";
import { useCanShare, useReducedMotion } from "../hooks/use-browser";
import type { BouquetWords } from "../types";
import { downloadBlob, downloadUrl, shareFile } from "../utils/download";
import { ToolbarButton } from "./toolbar-button";

/** Gravações longas geram arquivos enormes: encerra sozinha depois deste tempo. */
const MAX_RECORDING_SECONDS = 60;

type RecordingStatus = "idle" | "recording" | "saving";

interface RecordedVideo {
  url: string;
  format: RecordingFormat;
}

export interface WordBouquetViewProps {
  words: BouquetWords;
  referenceSrc?: string;
  /** Texto discreto no canto superior esquerdo. */
  caption?: ReactNode;
  /** Botões extras no início da barra (ex.: abrir o editor). */
  toolbarStart?: ReactNode;
  /** Incrementar este número reinicia a animação de formação. */
  replaySignal?: number;
}

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Visualização do Buquê de Palavras: canvas em tela cheia + controles.
 * É o MESMO componente na prévia do editor e na página final do presente.
 */
export function WordBouquetView({
  words,
  referenceSrc = DEFAULT_REFERENCE_SRC,
  caption,
  toolbarStart,
  replaySignal = 0,
}: WordBouquetViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BouquetRenderer | null>(null);
  const recorderRef = useRef<CanvasRecorder | null>(null);
  const recordStartRef = useRef(0);
  const videoUrlRef = useRef<string | null>(null);

  const reducedMotion = useReducedMotion();
  const canShare = useCanShare();
  const [state, setState] = useState<RendererState | null>(null);
  const [recording, setRecording] = useState<RecordingStatus>("idle");
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [video, setVideo] = useState<RecordedVideo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [idle, setIdle] = useState(false);

  // Um único renderizador por canvas; destruído ao desmontar.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new BouquetRenderer(canvas, { referenceSrc, onStateChange: setState });
    rendererRef.current = renderer;
    return () => {
      recorderRef.current?.abort();
      recorderRef.current = null;
      renderer.destroy();
      rendererRef.current = null;
    };
  }, [referenceSrc]);

  useEffect(() => {
    rendererRef.current?.setWords(words);
  }, [words, referenceSrc]);

  useEffect(() => {
    rendererRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion, referenceSrc]);

  useEffect(() => {
    if (replaySignal > 0) rendererRef.current?.replay();
  }, [replaySignal]);

  // Libera o vídeo gravado ao desmontar.
  useEffect(
    () => () => {
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    },
    [],
  );

  // Mensagens curtas somem sozinhas.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Controles ficam mais discretos quando a pessoa para de interagir.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), 3200);
    };
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  const stopRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    setRecording("saving");
    const result = await recorder.stop();
    recorderRef.current = null;
    rendererRef.current?.setForceAnimate(false);
    setRecording("idle");
    if (!result) {
      setNotice("Não foi possível gerar o vídeo. Tente gravar novamente.");
      return;
    }
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    const url = URL.createObjectURL(result.blob);
    videoUrlRef.current = url;
    setVideo({ url, format: result.format });
    setNotice("Vídeo pronto. Use o botão de download para salvar.");
  }, []);

  // Cronômetro da gravação (e limite de duração).
  useEffect(() => {
    if (recording !== "recording") return;
    const interval = setInterval(() => {
      const seconds = (performance.now() - recordStartRef.current) / 1000;
      setRecordSeconds(seconds);
      if (seconds >= MAX_RECORDING_SECONDS) void stopRecording();
    }, 250);
    return () => clearInterval(interval);
  }, [recording, stopRecording]);

  const startRecording = () => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!renderer || !canvas) return;
    const support = getRecordingSupport(canvas);
    if (!support.supported) {
      setNotice(support.reason);
      return;
    }
    try {
      const recorder = new CanvasRecorder(canvas, support.format);
      // O vídeo mostra a animação completa: força o movimento e recomeça a formação.
      renderer.setForceAnimate(true);
      renderer.replay();
      recorder.start(30);
      recorderRef.current = recorder;
      recordStartRef.current = performance.now();
      setRecordSeconds(0);
      setRecording("recording");
    } catch {
      renderer.setForceAnimate(false);
      setNotice("Não foi possível iniciar a gravação neste navegador.");
    }
  };

  const togglePause = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    if (renderer.isPaused) renderer.resume();
    else renderer.pause();
  };

  const savePng = async () => {
    const blob = await rendererRef.current?.toPngBlob();
    if (blob) downloadBlob(blob, "buque-de-palavras.png");
    else setNotice("Não foi possível gerar a imagem.");
  };

  const shareImage = async () => {
    const blob = await rendererRef.current?.toPngBlob();
    if (!blob) return;
    const file = new File([blob], "buque-de-palavras.png", { type: "image/png" });
    const outcome = await shareFile(file, "Buquê de Palavras", "Um buquê feito de palavras, para você.");
    if (outcome === "unsupported") {
      downloadBlob(blob, "buque-de-palavras.png");
      setNotice("Este navegador não compartilha imagens; a imagem foi baixada.");
    }
  };

  const ready = state !== null && state.phase !== "loading";
  const paused = state?.paused ?? false;
  const isRecording = recording === "recording";

  return (
    <div className="fixed inset-0 overflow-hidden bg-black text-white">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Buquê de flores formado por milhares de letras coloridas, com uma borboleta azul voando ao redor."
      />

      {caption ? (
        <p className="pointer-events-none absolute left-5 top-[max(1.25rem,env(safe-area-inset-top))] text-[10px] uppercase tracking-[0.32em] text-white/40 sm:left-8 sm:top-7">
          {caption}
        </p>
      ) : null}

      {isRecording || recording === "saving" ? (
        <p
          className="absolute right-5 top-[max(1.25rem,env(safe-area-inset-top))] flex items-center gap-2 text-[11px] tracking-[0.2em] text-white/70 sm:right-8 sm:top-7"
          role="status"
        >
          <span className="size-2 rounded-full bg-[#ff3b5c] motion-safe:animate-pulse" aria-hidden />
          {isRecording ? `REC ${formatSeconds(recordSeconds)}` : "salvando vídeo…"}
        </p>
      ) : null}

      <p
        className={`pointer-events-none absolute inset-x-0 top-1/2 text-center text-[11px] tracking-[0.3em] text-white/40 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
        aria-live="polite"
      >
        {ready ? "" : "colhendo as palavras…"}
      </p>

      {notice ? (
        <p
          className="absolute inset-x-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.25rem)] mx-auto w-fit max-w-md rounded-full border border-white/10 bg-black/70 px-4 py-2 text-center text-[11px] leading-relaxed text-white/75 backdrop-blur-md"
          role="status"
        >
          {notice}
        </p>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div
          role="toolbar"
          aria-label="Controles do buquê"
          className={`pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-white/10 bg-black/60 p-1 backdrop-blur-md transition-opacity duration-500 focus-within:opacity-100 hover:opacity-100 ${idle && !isRecording ? "opacity-40" : "opacity-100"}`}
        >
          {toolbarStart}
          <ToolbarButton
            label={paused ? "Retomar" : "Pausar"}
            short={paused ? "retomar" : "pausar"}
            onClick={togglePause}
            disabled={!ready || state?.still === true}
            pressed={paused}
          >
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </ToolbarButton>
          <ToolbarButton label="Montar novamente" short="remontar" onClick={() => rendererRef.current?.replay()} disabled={!ready}>
            <RotateCcw aria-hidden />
          </ToolbarButton>
          <ToolbarButton label="Baixar imagem PNG" short="png" onClick={savePng} disabled={!ready}>
            <ImageDown aria-hidden />
          </ToolbarButton>
          {isRecording ? (
            <ToolbarButton label="Encerrar gravação" short="parar" onClick={() => void stopRecording()} tone="alert">
              <Square aria-hidden />
            </ToolbarButton>
          ) : (
            <ToolbarButton
              label="Gravar vídeo da animação"
              short="gravar"
              onClick={startRecording}
              disabled={!ready || recording === "saving"}
            >
              <Circle aria-hidden />
            </ToolbarButton>
          )}
          {video ? (
            <ToolbarButton
              label={`Baixar vídeo ${video.format.extension.toUpperCase()}`}
              short={video.format.extension}
              onClick={() => downloadUrl(video.url, `buque-de-palavras.${video.format.extension}`)}
              tone="highlight"
            >
              <Download aria-hidden />
            </ToolbarButton>
          ) : null}
          {canShare ? (
            <ToolbarButton label="Compartilhar imagem" short="enviar" onClick={() => void shareImage()} disabled={!ready}>
              <Share2 aria-hidden />
            </ToolbarButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
