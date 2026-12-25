import { DEFAULT_WORDS } from "../constants";
import type { BouquetWords } from "../types";
import { wordsKey } from "../schemas/validation";
import { ARRIVAL_GLOW, buildComposition, sampleReference, type Composition, type Glyph, type ReferenceSamples } from "./composition";
import {
  generateBouquetReference,
  generateButterflyReference,
  loadReferenceImage,
  rasterizeImage,
} from "./reference";
import type { PixelSource } from "./sampling";

/**
 * Renderizador do Buquê de Palavras (Canvas 2D, sem React).
 *
 * Ciclo de vida:
 *   carregar referência → amostrar (uma vez) → montar letras → animação de
 *   entrada → "assar" a composição num canvas auxiliar → animação contínua
 *   (zoom, borboleta, partículas) desenhando apenas imagens prontas.
 *
 * Há no máximo UM requestAnimationFrame ativo por instância, e `destroy()`
 * cancela tudo (loop, observers e timers).
 */

export type BouquetPhase = "loading" | "forming" | "formed";
export type ReferenceKind = "image" | "generated";

export interface RendererState {
  phase: BouquetPhase;
  paused: boolean;
  /** Se a animação está desligada por preferência de movimento reduzido. */
  still: boolean;
  reference: ReferenceKind | null;
  glyphCount: number;
}

export interface RendererOptions {
  referenceSrc: string;
  onStateChange?: (state: RendererState) => void;
}

/* Ajustes visuais ---------------------------------------------------------- */

/** Limite do devicePixelRatio e da área total do canvas. */
const MAX_DPR = 2;
const MAX_CANVAS_PIXELS = 6_000_000;
/** Largura (CSS px) abaixo da qual a grade fica mais grossa: menos letras, mais legíveis. */
const SMALL_SCREEN = 640;
const CELL_SIZE_DEFAULT = 6;
const CELL_SIZE_SMALL = 8;
/** Mínimo de células para a imagem ser considerada válida. */
const MIN_CELLS = 150;
/** Tamanho da fonte em relação à célula (fonte monoespaçada: largura ≈ 0,6em). */
const FONT_SCALE = 1.32;
/** Zoom contínuo: amplitude e período (s). */
const ZOOM_AMPLITUDE = 0.045;
const ZOOM_PERIOD = 16;
/** O canvas "assado" é maior que o necessário para o zoom não borrar as letras. */
const BAKE_SCALE = 1 + ZOOM_AMPLITUDE + 0.01;
/** Borboleta: período da volta, frequência das asas (Hz) e tempo de decolagem (s). */
const BUTTERFLY_ORBIT_PERIOD = 26;
const BUTTERFLY_FLAP_HZ = 1.6;
const BUTTERFLY_TAKEOFF = 3;
/** Partículas: quantidade por tamanho de tela. */
const PARTICLES_LARGE = 56;
const PARTICLES_SMALL = 28;
const PARTICLE_COLORS = ["255,244,232", "255,190,210", "255,226,170"];
/** Brilhos ocasionais em letras já formadas. */
const TWINKLE_SLOTS = 28;

interface Particle {
  x: number;
  y: number;
  vy: number;
  sway: number;
  swayHz: number;
  phase: number;
  size: number;
  alpha: number;
  twinkleHz: number;
  color: number;
}

interface Baked {
  sharp: HTMLCanvasElement;
  glow: HTMLCanvasElement | null;
  /** Retângulo coberto, em pixels do canvas, sem zoom. */
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Sprite {
  canvas: HTMLCanvasElement;
  /** Ponto do sprite que corresponde ao centro (eixo do corpo) da borboleta. */
  ax: number;
  ay: number;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Zera o canvas auxiliar: o Safari do iPhone limita a memória de canvas e demora a devolvê-la sozinho. */
function releaseCanvas(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}

function supportsFilter(ctx: CanvasRenderingContext2D): boolean {
  if (!("filter" in ctx)) return false;
  ctx.filter = "blur(1px)";
  const ok = ctx.filter === "blur(1px)";
  ctx.filter = "none";
  return ok;
}

export class BouquetRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly options: RendererOptions;

  private words: BouquetWords = DEFAULT_WORDS;
  private wordsKey = wordsKey(DEFAULT_WORDS);
  private reducedMotion = false;
  private forceAnimate = false;
  private destroyed = false;

  private fontFamily = "monospace";
  private source: PixelSource | null = null;
  private referenceKind: ReferenceKind | null = null;
  private samplesCache = new Map<number, ReferenceSamples>();
  private samples: ReferenceSamples | null = null;
  private composition: Composition | null = null;

  // Layout (pixels do canvas).
  private cssWidth = 0;
  private cssHeight = 0;
  private dpr = 1;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  // Tempo.
  private rafId = 0;
  private running = false;
  private paused = false;
  private lastTimestamp = 0;
  /** Segundos desde o início da animação de entrada. */
  private time = 0;

  // Camadas pré-renderizadas.
  private baked: Baked | null = null;
  private sprite: Sprite | null = null;
  private particles: Particle[] = [];
  private particleSprites: HTMLCanvasElement[] = [];

  private resizeObserver: ResizeObserver | null = null;
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;
  private lastState: RendererState | null = null;
  private phase: BouquetPhase = "loading";

  constructor(canvas: HTMLCanvasElement, options: RendererOptions) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D indisponível.");
    this.canvas = canvas;
    this.ctx = ctx;
    this.options = options;
    this.particleSprites = PARTICLE_COLORS.map((rgb) => {
      const sprite = makeCanvas(32, 32);
      const sctx = sprite.getContext("2d")!;
      const gradient = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gradient.addColorStop(0, `rgba(${rgb},1)`);
      gradient.addColorStop(0.25, `rgba(${rgb},0.55)`);
      gradient.addColorStop(1, `rgba(${rgb},0)`);
      sctx.fillStyle = gradient;
      sctx.fillRect(0, 0, 32, 32);
      return sprite;
    });
    this.measure();
    this.paintBackground();
    void this.init();
  }

  /* API pública ------------------------------------------------------------ */

  setWords(words: BouquetWords): void {
    const key = wordsKey(words);
    if (key === this.wordsKey) return;
    this.words = words;
    this.wordsKey = key;
    if (!this.samples) return;
    this.composition = buildComposition(this.samples, this.words);
    this.invalidateLayers();
    this.replay();
  }

  setReducedMotion(reduced: boolean): void {
    if (reduced === this.reducedMotion) return;
    this.reducedMotion = reduced;
    this.applyMotionPreference();
  }

  /** Força a animação mesmo com movimento reduzido (usado durante a gravação de vídeo). */
  setForceAnimate(force: boolean): void {
    if (force === this.forceAnimate) return;
    this.forceAnimate = force;
    this.applyMotionPreference();
  }

  /** Reinicia a formação do buquê. */
  replay(): void {
    if (!this.composition) return;
    this.time = 0;
    this.paused = false;
    if (this.animates) {
      this.setPhase("forming");
      this.start();
    } else {
      this.time = this.composition.formationEnd;
      this.setPhase("formed");
      this.renderFrame(0);
    }
    this.emit();
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.stop();
    this.emit();
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.animates) this.start();
    this.emit();
  }

  get isPaused(): boolean {
    return this.paused;
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  toPngBlob(): Promise<Blob | null> {
    return new Promise((resolve) => this.canvas.toBlob((blob) => resolve(blob), "image/png"));
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    this.invalidateLayers();
  }

  /* Inicialização ---------------------------------------------------------- */

  private get animates(): boolean {
    return !this.reducedMotion || this.forceAnimate;
  }

  private async init(): Promise<void> {
    this.fontFamily = getComputedStyle(this.canvas).fontFamily || "monospace";
    // Fonte e imagem em paralelo: em rede móvel, uma não espera a ida e volta da outra.
    const [image] = await Promise.all([loadReferenceImage(this.options.referenceSrc), this.loadFont()]);
    if (this.destroyed) return;
    const raster = image ? rasterizeImage(image) : null;
    if (raster && this.trySource(raster, "image")) {
      // Imagem local válida.
    } else {
      this.trySource(generateBouquetReference(), "generated");
    }
    if (this.destroyed || !this.samples) return;

    this.composition = buildComposition(this.samples, this.words);
    this.layout();
    this.initParticles();

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.scheduleResize());
      this.resizeObserver.observe(this.canvas);
    }
    this.replay();
  }

  private async loadFont(): Promise<void> {
    if (typeof document === "undefined" || !document.fonts?.load) return;
    try {
      await Promise.race([
        document.fonts.load(`600 16px ${this.fontFamily}`),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Sem a fonte, o navegador usa a monoespaçada padrão.
    }
  }

  /** Amostra a fonte; retorna false se ela não tiver células suficientes (imagem inválida). */
  private trySource(source: PixelSource, kind: ReferenceKind): boolean {
    const cellSize = this.cellSizeForScreen();
    const sampled = sampleReference(source, cellSize, generateButterflyReference);
    if (sampled.main.length < MIN_CELLS) return false;
    this.source = source;
    this.referenceKind = kind;
    this.samplesCache.clear();
    const samples: ReferenceSamples = { main: sampled.main, butterfly: sampled.butterfly, cellSize };
    this.samplesCache.set(cellSize, samples);
    this.samples = samples;
    return true;
  }

  private cellSizeForScreen(): number {
    return this.cssWidth > 0 && this.cssWidth < SMALL_SCREEN ? CELL_SIZE_SMALL : CELL_SIZE_DEFAULT;
  }

  /* Layout ----------------------------------------------------------------- */

  /** Lê o tamanho da tela e ajusta o canvas; devolve se algo mudou. */
  private measure(): boolean {
    const rect = this.canvas.getBoundingClientRect();
    const { cssWidth, cssHeight, dpr: previousDpr } = this;
    this.cssWidth = Math.max(1, rect.width);
    this.cssHeight = Math.max(1, rect.height);
    let dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const pixels = this.cssWidth * this.cssHeight * dpr * dpr;
    if (pixels > MAX_CANVAS_PIXELS) dpr *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
    this.dpr = dpr;
    const width = Math.round(this.cssWidth * dpr);
    const height = Math.round(this.cssHeight * dpr);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    return this.cssWidth !== cssWidth || this.cssHeight !== cssHeight || dpr !== previousDpr;
  }

  /** Enquadra a composição no canvas, deixando espaço para os controles. */
  private layout(): void {
    if (!this.composition) return;
    const { bounds } = this.composition;
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;
    const small = this.cssWidth < SMALL_SCREEN;
    const padX = this.cssWidth * (small ? 0.07 : 0.06);
    const padTop = Math.max(48, this.cssHeight * 0.08);
    const padBottom = (small ? 96 : 84) + this.cssHeight * 0.03;
    const availW = Math.max(40, this.cssWidth - padX * 2);
    const availH = Math.max(40, this.cssHeight - padTop - padBottom);
    const cssScale = Math.min(availW / bw, availH / bh);
    this.scale = cssScale * this.dpr;
    this.offsetX = (this.canvas.width - bw * this.scale) / 2 - bounds.minX * this.scale;
    this.offsetY = padTop * this.dpr + (availH * this.dpr - bh * this.scale) / 2 - bounds.minY * this.scale;
  }

  private scheduleResize(): void {
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => {
      this.resizeTimer = null;
      if (this.destroyed) return;
      this.handleResize();
    }, 120);
  }

  private handleResize(): void {
    const previousCell = this.samples?.cellSize;
    // O observer sempre avisa uma vez ao começar: sem mudança real, manter as
    // camadas prontas e as partículas onde estão.
    if (!this.measure()) return;
    const cellSize = this.cellSizeForScreen();
    if (this.source && cellSize !== previousCell) {
      // Mudou a faixa de tela: reamostra (uma vez) com a nova grade.
      let samples = this.samplesCache.get(cellSize);
      if (!samples) {
        const sampled = sampleReference(this.source, cellSize, generateButterflyReference);
        samples = { main: sampled.main, butterfly: sampled.butterfly, cellSize };
        this.samplesCache.set(cellSize, samples);
      }
      this.samples = samples;
      this.composition = buildComposition(samples, this.words);
    }
    this.layout();
    this.invalidateLayers();
    this.initParticles();
    if (!this.running) this.renderFrame(0);
  }

  private invalidateLayers(): void {
    releaseCanvas(this.baked?.sharp);
    releaseCanvas(this.baked?.glow);
    releaseCanvas(this.sprite?.canvas);
    this.baked = null;
    this.sprite = null;
  }

  private applyMotionPreference(): void {
    if (!this.composition) {
      this.emit();
      return;
    }
    if (this.animates) {
      if (!this.paused) this.start();
    } else {
      this.stop();
      this.time = Math.max(this.time, this.composition.formationEnd);
      this.setPhase("formed");
      this.renderFrame(0);
    }
    this.emit();
  }

  /* Loop ------------------------------------------------------------------- */

  private start(): void {
    if (this.running || this.destroyed) return;
    this.running = true;
    this.lastTimestamp = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stop(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  private tick = (timestamp: number): void => {
    this.rafId = 0;
    if (!this.running || this.destroyed) return;
    // dt limitado: ao voltar de uma aba oculta, a animação não "pula".
    const dt = this.lastTimestamp ? Math.min(0.1, (timestamp - this.lastTimestamp) / 1000) : 0;
    this.lastTimestamp = timestamp;
    this.time += dt;
    this.renderFrame(dt);
    this.rafId = requestAnimationFrame(this.tick);
  };

  /* Desenho ---------------------------------------------------------------- */

  private paintBackground(): void {
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.fillStyle = "#000";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private font(cellSize: number, zoom = 1): string {
    const px = Math.max(1, cellSize * this.scale * FONT_SCALE * zoom);
    return `600 ${px.toFixed(2)}px ${this.fontFamily}`;
  }

  private renderFrame(dt: number): void {
    const composition = this.composition;
    this.paintBackground();
    if (!composition) return;

    const still = !this.animates;
    if (!still && this.time < composition.formationEnd) {
      this.setPhase("forming");
      this.drawFormation(composition);
      this.drawParticles(dt);
      return;
    }

    this.setPhase("formed");
    const t = still ? 0 : this.time - composition.formationEnd;
    const zoom = still ? 1 : 1 + ZOOM_AMPLITUDE * (1 - Math.cos((2 * Math.PI * t) / ZOOM_PERIOD)) * 0.5;
    this.drawBaked(composition, zoom, still ? 1 : clamp01(t / 0.9));
    if (!still) this.drawTwinkles(composition, t, zoom);
    this.drawButterfly(composition, t, still);
    if (!still) this.drawParticles(dt);
  }

  private toCanvasX(x: number): number {
    return this.offsetX + x * this.scale;
  }

  private toCanvasY(y: number): number {
    return this.offsetY + y * this.scale;
  }

  private drawGlyphsForming(glyphs: Glyph[], cellSize: number): void {
    const ctx = this.ctx;
    const t = this.time;
    ctx.font = this.font(cellSize);
    for (const g of glyphs) {
      const p = easeOutCubic(clamp01((t - g.delay) / g.duration));
      const x = g.sx + (g.x - g.sx) * p;
      const y = g.sy + (g.y - g.sy) * p;
      ctx.globalAlpha = 0.14 + 0.86 * p;
      ctx.fillStyle = g.color;
      ctx.fillText(g.ch, this.toCanvasX(x), this.toCanvasY(y));
    }
    // Brilho de chegada: uma segunda passada clara, só nas letras que acabaram de chegar.
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#fff";
    for (const g of glyphs) {
      const since = t - g.delay - g.duration;
      if (since < 0 || since >= ARRIVAL_GLOW) continue;
      const k = 1 - since / ARRIVAL_GLOW;
      ctx.globalAlpha = k * k * 0.85;
      ctx.fillText(g.ch, this.toCanvasX(g.x), this.toCanvasY(g.y));
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  private drawFormation(composition: Composition): void {
    const ctx = this.ctx;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.drawGlyphsForming(composition.glyphs, composition.cellSize);
    if (composition.butterfly) this.drawGlyphsForming(composition.butterfly.glyphs, composition.butterfly.cellSize);
  }

  /** Pré-renderiza a composição formada (letras nítidas + camada de brilho). */
  private bake(composition: Composition): Baked {
    const pad = composition.cellSize * this.scale * 2;
    const x = this.toCanvasX(composition.bounds.minX) - pad;
    const y = this.toCanvasY(composition.bounds.minY) - pad;
    const w = (composition.bounds.maxX - composition.bounds.minX) * this.scale + pad * 2;
    const h = (composition.bounds.maxY - composition.bounds.minY) * this.scale + pad * 2;

    const sharp = makeCanvas(w * BAKE_SCALE, h * BAKE_SCALE);
    const sctx = sharp.getContext("2d")!;
    sctx.setTransform(BAKE_SCALE, 0, 0, BAKE_SCALE, -x * BAKE_SCALE, -y * BAKE_SCALE);
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.font = this.font(composition.cellSize);
    for (const g of composition.glyphs) {
      sctx.fillStyle = g.color;
      sctx.fillText(g.ch, this.toCanvasX(g.x), this.toCanvasY(g.y));
    }

    // Camada de brilho em meia resolução (é borrada de qualquer forma).
    let glow: HTMLCanvasElement | null = makeCanvas(sharp.width / 2, sharp.height / 2);
    const gctx = glow.getContext("2d")!;
    if (supportsFilter(gctx)) {
      gctx.filter = `blur(${Math.max(2, composition.cellSize * this.scale * 0.45).toFixed(1)}px)`;
      gctx.drawImage(sharp, 0, 0, glow.width, glow.height);
      gctx.filter = "none";
    } else {
      releaseCanvas(glow);
      glow = null;
    }
    return { sharp, glow, x, y, w, h };
  }

  private drawBaked(composition: Composition, zoom: number, glowIn: number): void {
    if (!this.baked) this.baked = this.bake(composition);
    const ctx = this.ctx;
    const { x, y, w, h } = this.baked;
    const pivotX = this.toCanvasX((composition.bounds.minX + composition.bounds.maxX) / 2);
    const pivotY = this.toCanvasY((composition.bounds.minY + composition.bounds.maxY) / 2);
    const dx = pivotX + (x - pivotX) * zoom;
    const dy = pivotY + (y - pivotY) * zoom;
    ctx.drawImage(this.baked.sharp, dx, dy, w * zoom, h * zoom);
    if (this.baked.glow && glowIn > 0) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5 * glowIn;
      ctx.drawImage(this.baked.glow, dx, dy, w * zoom, h * zoom);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
  }

  /** Algumas letras acendem e apagam devagar, como se a obra respirasse. */
  private drawTwinkles(composition: Composition, t: number, zoom: number): void {
    const glyphs = composition.glyphs;
    if (glyphs.length === 0) return;
    const ctx = this.ctx;
    const pivotX = this.toCanvasX((composition.bounds.minX + composition.bounds.maxX) / 2);
    const pivotY = this.toCanvasY((composition.bounds.minY + composition.bounds.maxY) / 2);
    ctx.font = this.font(composition.cellSize, zoom);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#fff";
    const slots = Math.min(TWINKLE_SLOTS, Math.ceil(glyphs.length / 80));
    for (let i = 0; i < slots; i++) {
      const period = 2.4 + (i % 5) * 0.41;
      const local = (t + i * 0.73) / period;
      const cycle = Math.floor(local);
      const env = Math.sin(Math.PI * (local - cycle));
      const g = glyphs[hash(i * 7919 + cycle * 104729) % glyphs.length];
      ctx.globalAlpha = env * env * 0.6;
      ctx.fillText(g.ch, pivotX + (this.toCanvasX(g.x) - pivotX) * zoom, pivotY + (this.toCanvasY(g.y) - pivotY) * zoom);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  /** Pré-renderiza a borboleta num sprite com um leve brilho azul. */
  private buildSprite(composition: Composition): Sprite | null {
    const butterfly = composition.butterfly;
    if (!butterfly || butterfly.glyphs.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const g of butterfly.glyphs) {
      minX = Math.min(minX, g.x);
      minY = Math.min(minY, g.y);
      maxX = Math.max(maxX, g.x);
      maxY = Math.max(maxY, g.y);
    }
    const pad = butterfly.cellSize * this.scale * 2 + 8 * this.dpr;
    const width = (maxX - minX) * this.scale + pad * 2;
    const height = (maxY - minY) * this.scale + pad * 2;
    const canvas = makeCanvas(width, height);
    const sctx = canvas.getContext("2d")!;
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.font = this.font(butterfly.cellSize);
    sctx.shadowColor = "rgba(80, 170, 255, 0.85)";
    sctx.shadowBlur = 6 * this.dpr;
    for (const g of butterfly.glyphs) {
      sctx.fillStyle = g.color;
      sctx.fillText(g.ch, (g.x - minX) * this.scale + pad, (g.y - minY) * this.scale + pad);
    }
    return {
      canvas,
      ax: (butterfly.home.x - minX) * this.scale + pad,
      ay: (butterfly.home.y - minY) * this.scale + pad,
    };
  }

  /** Trajetória senoidal em volta da parte alta do buquê. */
  private butterflyOrbit(composition: Composition, t: number, spriteWidth: number): { x: number; y: number } {
    const { bounds } = composition;
    const butterfly = composition.butterfly!;
    const cx = this.toCanvasX((bounds.minX + bounds.maxX) / 2);
    const bw = (bounds.maxX - bounds.minX) * this.scale;
    const bh = (bounds.maxY - bounds.minY) * this.scale;
    const cy = this.toCanvasY(bounds.minY) + bh * 0.36;
    const rx = Math.max(10, Math.min(bw * 0.6, this.canvas.width / 2 - spriteWidth * 0.55));
    const ry = bh * 0.3;
    const homeX = this.toCanvasX(butterfly.home.x);
    // Começa a volta no ponto da órbita mais próximo da posição de repouso.
    const theta0 = Math.asin(Math.max(-1, Math.min(1, (homeX - cx) / rx)));
    const theta = theta0 + (2 * Math.PI * t) / BUTTERFLY_ORBIT_PERIOD;
    return {
      x: cx + rx * Math.sin(theta),
      y: cy - ry * 0.9 * Math.cos(theta) + ry * 0.16 * Math.sin(3 * theta) + 4 * this.dpr * Math.sin(2 * Math.PI * 0.8 * t),
    };
  }

  private drawButterfly(composition: Composition, t: number, still: boolean): void {
    if (!composition.butterfly) return;
    if (!this.sprite) this.sprite = this.buildSprite(composition);
    const sprite = this.sprite;
    if (!sprite) return;
    const ctx = this.ctx;
    const home = { x: this.toCanvasX(composition.butterfly.home.x), y: this.toCanvasY(composition.butterfly.home.y) };

    let x = home.x;
    let y = home.y;
    let tilt = 0;
    let open = 1;
    if (!still) {
      const takeoff = easeInOutSine(clamp01(t / BUTTERFLY_TAKEOFF));
      const a = this.butterflyOrbit(composition, t, sprite.canvas.width);
      const b = this.butterflyOrbit(composition, t + 0.1, sprite.canvas.width);
      x = home.x + (a.x - home.x) * takeoff;
      y = home.y + (a.y - home.y) * takeoff;
      tilt = Math.max(-0.35, Math.min(0.35, ((b.x - a.x) / this.dpr) * 0.02)) * takeoff;
      // Asas: abrem e fecham suavemente; o bater começa devagar na decolagem.
      const flap = 0.5 + 0.5 * Math.cos(2 * Math.PI * BUTTERFLY_FLAP_HZ * t);
      const amplitude = 0.3 + 0.7 * clamp01(t / 1.2);
      open = 1 - (1 - (0.22 + 0.78 * Math.pow(flap, 0.75))) * amplitude;
    }

    const { canvas, ax, ay } = sprite;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    // Asa esquerda e direita escaladas na horizontal em torno do corpo.
    ctx.save();
    ctx.scale(open, 1);
    ctx.drawImage(canvas, 0, 0, ax, canvas.height, -ax, -ay, ax, canvas.height);
    ctx.drawImage(canvas, ax, 0, canvas.width - ax, canvas.height, 0, -ay, canvas.width - ax, canvas.height);
    ctx.restore();
    ctx.restore();
  }

  /* Partículas ------------------------------------------------------------- */

  private initParticles(): void {
    const count = this.cssWidth < SMALL_SCREEN ? PARTICLES_SMALL : PARTICLES_LARGE;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const d = this.dpr;
    this.particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vy: (8 + Math.random() * 20) * d,
      sway: (4 + Math.random() * 12) * d,
      swayHz: 0.1 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      size: (0.7 + Math.random() * 1.6) * d,
      alpha: 0.25 + Math.random() * 0.55,
      twinkleHz: 0.2 + Math.random() * 0.6,
      color: Math.floor(Math.random() * PARTICLE_COLORS.length),
    }));
  }

  private drawParticles(dt: number): void {
    const ctx = this.ctx;
    const h = this.canvas.height;
    const w = this.canvas.width;
    const t = this.time;
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.particles) {
      p.y += p.vy * dt;
      if (p.y > h + 12) {
        p.y = -12;
        p.x = Math.random() * w;
      }
      const x = p.x + Math.sin(2 * Math.PI * p.swayHz * t + p.phase) * p.sway;
      const twinkle = 0.55 + 0.45 * Math.sin(2 * Math.PI * p.twinkleHz * t + p.phase);
      const s = p.size * 5;
      ctx.globalAlpha = p.alpha * twinkle;
      ctx.drawImage(this.particleSprites[p.color], x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  /* Estado ----------------------------------------------------------------- */

  private setPhase(phase: BouquetPhase): void {
    if (this.phase === phase) return;
    this.phase = phase;
    this.emit();
  }

  private emit(): void {
    const state: RendererState = {
      phase: this.phase,
      paused: this.paused,
      still: !this.animates,
      reference: this.referenceKind,
      glyphCount: this.composition
        ? this.composition.glyphs.length + (this.composition.butterfly?.glyphs.length ?? 0)
        : 0,
    };
    const last = this.lastState;
    if (
      last &&
      last.phase === state.phase &&
      last.paused === state.paused &&
      last.still === state.still &&
      last.reference === state.reference &&
      last.glyphCount === state.glyphCount
    ) {
      return;
    }
    this.lastState = state;
    this.options.onStateChange?.(state);
  }
}
