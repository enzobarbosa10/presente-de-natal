/**
 * Gravação de vídeo do canvas com MediaRecorder + captureStream.
 *
 * Prefere WebM (VP9 → VP8 → genérico). Se o navegador não gravar WebM
 * (ex.: Safari antigo), cai para MP4 quando disponível; sem nenhum dos dois,
 * `getRecordingSupport()` informa que a gravação não é suportada.
 */

const MIME_CANDIDATES: { mimeType: string; extension: "webm" | "mp4" }[] = [
  { mimeType: "video/webm;codecs=vp9", extension: "webm" },
  { mimeType: "video/webm;codecs=vp8", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
  { mimeType: "video/mp4;codecs=avc1", extension: "mp4" },
  { mimeType: "video/mp4", extension: "mp4" },
];

export interface RecordingFormat {
  mimeType: string;
  extension: "webm" | "mp4";
}

export type RecordingSupport = { supported: true; format: RecordingFormat } | { supported: false; reason: string };

export function getRecordingSupport(canvas: HTMLCanvasElement | null): RecordingSupport {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return { supported: false, reason: "Este navegador não permite gravar vídeo." };
  }
  if (!canvas || typeof canvas.captureStream !== "function") {
    return { supported: false, reason: "Este navegador não permite capturar a animação." };
  }
  const isSupported = typeof MediaRecorder.isTypeSupported === "function" ? MediaRecorder.isTypeSupported : () => false;
  const format = MIME_CANDIDATES.find((candidate) => isSupported(candidate.mimeType));
  if (!format) return { supported: false, reason: "Nenhum formato de vídeo compatível neste navegador." };
  return { supported: true, format };
}

export interface RecordingResult {
  blob: Blob;
  format: RecordingFormat;
}

export class CanvasRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private stopPromise: Promise<RecordingResult | null> | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly format: RecordingFormat,
  ) {}

  get recording(): boolean {
    return this.recorder?.state === "recording";
  }

  start(fps = 30): void {
    if (this.recorder) return;
    this.stream = this.canvas.captureStream(fps);
    this.chunks = [];
    const recorder = new MediaRecorder(this.stream, {
      mimeType: this.format.mimeType,
      videoBitsPerSecond: 8_000_000,
    });
    this.recorder = recorder;
    this.stopPromise = new Promise((resolve) => {
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) this.chunks.push(event.data);
      };
      recorder.onstop = () => {
        const type = this.format.mimeType.split(";")[0];
        const blob = new Blob(this.chunks, { type });
        this.cleanup();
        resolve(blob.size > 0 ? { blob, format: this.format } : null);
      };
      recorder.onerror = () => {
        this.cleanup();
        resolve(null);
      };
    });
    // Fatias de 1 s: se a aba fechar no meio, ao menos parte do vídeo existe.
    recorder.start(1000);
  }

  /** Encerra e devolve o vídeo (ou null se nada foi gravado). */
  stop(): Promise<RecordingResult | null> {
    if (!this.recorder || !this.stopPromise) return Promise.resolve(null);
    if (this.recorder.state !== "inactive") this.recorder.stop();
    return this.stopPromise;
  }

  /** Descarta a gravação sem gerar arquivo (ex.: ao sair da página). */
  abort(): void {
    if (this.recorder && this.recorder.state !== "inactive") {
      this.recorder.ondataavailable = null;
      this.recorder.stop();
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.recorder = null;
  }
}
