import { createRandom } from "@/features/word-bouquet/engine/random";

/**
 * Árvore de Natal de palavras (Canvas 2D, sem React).
 *
 * Mesma ideia do Buquê de Palavras: uma arte de referência é desenhada fora da
 * tela, dividida em células, e cada célula vira uma letra que voa até o seu
 * lugar. Aqui a referência é desenhada por código (não há imagem), em camadas,
 * e cada camada é "escrita" com a sua palavra.
 */

export type TreeRegion = "trunk" | "foliage" | "garland" | "ornament" | "star";

export type TreeWords = Record<TreeRegion, string>;

interface Glyph {
  ch: string;
  color: string;
  x: number;
  y: number;
  sx: number;
  sy: number;
  delay: number;
  duration: number;
  region: TreeRegion;
}

interface Layout {
  glyphs: Glyph[];
  cell: number;
  /** Fim da animação de entrada (com o brilho de chegada), em segundos. */
  formationEnd: number;
  star: { x: number; y: number; r: number };
}

/* Ajustes ------------------------------------------------------------------ */

/** Espaço da arte de referência (proporção 3:4). */
const REF_W = 600;
const REF_H = 800;
const MAX_DPR = 2;
const SMALL_SCREEN = 640;
const CELL_DEFAULT = 7;
const CELL_SMALL = 8;
const FONT_SCALE = 1.32;
const COVERAGE_MIN = 0.4;
const ARRIVAL_GLOW = 0.4;
/** Pequena pausa antes das letras partirem (a tela de abertura ainda está saindo). */
const START_OFFSET = 0.2;
/** Ordem de chegada: tronco e folhas primeiro, a estrela por último. */
const REGION_DELAY: Record<TreeRegion, number> = {
  trunk: 0,
  foliage: 0.05,
  garland: 0.25,
  ornament: 0.35,
  star: 0.5,
};
/** Camadas em ordem de desenho: a de cima vence quando ocupam a mesma célula. */
const LAYER_ORDER: readonly TreeRegion[] = ["trunk", "foliage", "garland", "ornament", "star"];
/** Regiões pequenas repetem a palavra sem espaço, para não ficarem ralas. */
const DENSE_REGIONS = new Set<TreeRegion>(["star", "ornament", "trunk"]);

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/* Arte de referência -------------------------------------------------------- */

/** Andares da copa: ápice, base e meia largura da base (em unidades da referência). */
const TIERS = [
  { apex: 120, base: 330, half: 150 },
  { apex: 225, base: 495, half: 215 },
  { apex: 360, base: 665, half: 270 },
] as const;

const ORNAMENTS: readonly { x: number; y: number; r: number; color: string }[] = [
  { x: 262, y: 290, r: 15, color: "#e0354f" },
  { x: 345, y: 255, r: 13, color: "#f2c35b" },
  { x: 205, y: 445, r: 17, color: "#f2c35b" },
  { x: 318, y: 400, r: 16, color: "#e0354f" },
  { x: 410, y: 470, r: 15, color: "#e0354f" },
  { x: 150, y: 625, r: 18, color: "#e0354f" },
  { x: 255, y: 575, r: 17, color: "#f2c35b" },
  { x: 365, y: 610, r: 18, color: "#e0354f" },
  { x: 460, y: 630, r: 16, color: "#f2c35b" },
];

const STAR = { x: 300, y: 100, r: 54 };

function foliagePath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  for (const tier of TIERS) {
    ctx.moveTo(300, tier.apex);
    ctx.lineTo(300 + tier.half, tier.base);
    // Base arredondada para baixo, como galhos pesados.
    ctx.quadraticCurveTo(300, tier.base + 48, 300 - tier.half, tier.base);
    ctx.closePath();
  }
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawLayer(ctx: CanvasRenderingContext2D, region: TreeRegion): void {
  switch (region) {
    case "trunk": {
      const gradient = ctx.createLinearGradient(270, 0, 330, 0);
      gradient.addColorStop(0, "#6b4128");
      gradient.addColorStop(0.5, "#9a6440");
      gradient.addColorStop(1, "#6b4128");
      ctx.fillStyle = gradient;
      ctx.fillRect(268, 650, 64, 95);
      break;
    }
    case "foliage": {
      const gradient = ctx.createLinearGradient(0, 120, 0, 720);
      gradient.addColorStop(0, "#6ad795");
      gradient.addColorStop(0.55, "#3aab68");
      gradient.addColorStop(1, "#2a8a55");
      ctx.fillStyle = gradient;
      foliagePath(ctx);
      ctx.fill();
      break;
    }
    case "garland": {
      ctx.save();
      foliagePath(ctx);
      ctx.clip();
      ctx.strokeStyle = "#f0cf7a";
      ctx.lineWidth = 15;
      ctx.lineCap = "round";
      for (const [y, rise] of [
        [205, 55],
        [345, 70],
        [505, 80],
        [600, 70],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.quadraticCurveTo(300, y + rise * 1.4, 560, y + rise);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case "ornament":
      for (const o of ORNAMENTS) {
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "star": {
      ctx.fillStyle = "#ffd978";
      starPath(ctx, STAR.x, STAR.y, STAR.r);
      ctx.fill();
      break;
    }
  }
}

/* Amostragem ---------------------------------------------------------------- */

interface Cell {
  col: number;
  row: number;
  x: number;
  y: number;
  color: string;
  region: TreeRegion;
}

/** Piso de brilho para as letras continuarem legíveis sobre o céu escuro. */
function displayColor(r: number, g: number, b: number): string {
  const v = Math.max(r, g, b) / 255;
  if (v > 0 && v < 0.42) {
    const k = 0.42 / v;
    r = Math.min(255, Math.round(r * k));
    g = Math.min(255, Math.round(g * k));
    b = Math.min(255, Math.round(b * k));
  }
  return `rgb(${r},${g},${b})`;
}

/** Desenha cada camada fora da tela e devolve as células cobertas (a camada de cima vence). */
function sampleTree(width: number, height: number, cell: number): Cell[] {
  const scale = width / REF_W;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  const cols = Math.floor(canvas.width / cell);
  const rows = Math.floor(canvas.height / cell);
  const cells = new Map<number, Cell>();

  for (const region of LAYER_ORDER) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawLayer(ctx, region);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x0 = Math.floor(col * cell);
        const y0 = Math.floor(row * cell);
        const x1 = Math.min(canvas.width, Math.floor((col + 1) * cell));
        const y1 = Math.min(canvas.height, Math.floor((row + 1) * cell));
        let count = 0;
        let fg = 0;
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const o = (y * canvas.width + x) * 4;
            count++;
            if (data[o + 3] < 96) continue;
            fg++;
            sr += data[o];
            sg += data[o + 1];
            sb += data[o + 2];
          }
        }
        if (count === 0 || fg / count < COVERAGE_MIN) continue;
        cells.set(row * cols + col, {
          col,
          row,
          x: (col + 0.5) * cell,
          y: (row + 0.5) * cell,
          color: displayColor(Math.round(sr / fg), Math.round(sg / fg), Math.round(sb / fg)),
          region,
        });
      }
    }
  }
  return [...cells.values()];
}

/* Composição ---------------------------------------------------------------- */

function wordChars(word: string, dense: boolean): string[] {
  const chars = Array.from(word.trim() || "natal");
  return !dense && chars.length >= 3 ? [...chars, " "] : chars.filter((ch) => ch !== " ");
}

function buildLayout(viewW: number, viewH: number, words: TreeWords, seed: number): Layout {
  // A árvore ocupa a maior área possível mantendo a proporção 3:4.
  const boxH = Math.min(viewH * 0.82, (viewW * 0.92 * REF_H) / REF_W);
  const boxW = (boxH * REF_W) / REF_H;
  const ox = (viewW - boxW) / 2;
  const oy = (viewH - boxH) / 2;
  const cell = viewW < SMALL_SCREEN ? CELL_SMALL : CELL_DEFAULT;
  const scale = boxW / REF_W;

  const random = createRandom(seed);
  const cells = sampleTree(boxW, boxH, cell);
  const charsByRegion = new Map<TreeRegion, string[]>();
  for (const region of LAYER_ORDER) charsByRegion.set(region, wordChars(words[region], DENSE_REGIONS.has(region)));

  const cx = viewW / 2;
  const cy = viewH / 2;
  const diagonal = Math.hypot(viewW, viewH);
  const glyphs: Glyph[] = [];
  let formationEnd = 0;

  for (const c of cells) {
    const chars = charsByRegion.get(c.region)!;
    // Mesmo padrão do buquê: a palavra continua na linha e desloca a cada linha.
    const ch = chars[(c.col + c.row) % chars.length];
    if (ch === " ") continue;
    let sx: number;
    let sy: number;
    if (random() < 0.3) {
      const angle = random() * Math.PI * 2;
      const distance = diagonal * (0.55 + random() * 0.4);
      sx = cx + Math.cos(angle) * distance;
      sy = cy + Math.sin(angle) * distance;
    } else {
      sx = ox - boxW * 0.3 + random() * boxW * 1.6;
      sy = oy - boxH * 0.15 + random() * boxH * 1.3;
    }
    const delay = START_OFFSET + REGION_DELAY[c.region] + random() * 0.35;
    const duration = 1.3 + random() * 0.25;
    formationEnd = Math.max(formationEnd, delay + duration);
    glyphs.push({ ch, color: c.color, x: ox + c.x, y: oy + c.y, sx, sy, delay, duration, region: c.region });
  }

  return {
    glyphs,
    cell,
    formationEnd: formationEnd + ARRIVAL_GLOW,
    star: { x: ox + STAR.x * scale, y: oy + STAR.y * scale, r: STAR.r * scale },
  };
}

/* Renderizador -------------------------------------------------------------- */

export interface WordTreeOptions {
  words: TreeWords;
  /** Tempo (s) que a árvore formada fica parada antes de `onFormed`. */
  hold?: number;
  onFormed: () => void;
}

/**
 * Anima a formação da árvore num canvas transparente que ocupa o elemento pai.
 * Devolve uma função que encerra tudo (loop, observer e listeners).
 */
export function startWordTree(canvas: HTMLCanvasElement, options: WordTreeOptions): {
  destroy: () => void;
  skip: () => void;
} {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    options.onFormed();
    return { destroy: () => {}, skip: () => {} };
  }
  const seed = 0x7ee5;
  const hold = options.hold ?? 0.6;
  const fontFamily = getComputedStyle(canvas).fontFamily || "sans-serif";
  let layout: Layout | null = null;
  let dpr = 1;
  let viewW = 0;
  let viewH = 0;
  let time = 0;
  let last: number | null = null;
  let rafId = 0;
  let formed = false;
  let destroyed = false;

  /** Remonta a árvore se o tamanho mudou; devolve false quando não havia nada a fazer. */
  const resize = (): boolean => {
    const rect = canvas.getBoundingClientRect();
    const nextW = Math.max(1, rect.width);
    const nextH = Math.max(1, rect.height);
    const nextDpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    // O ResizeObserver sempre avisa uma vez ao começar a observar: sem esta
    // checagem, a arte seria amostrada duas vezes logo na abertura.
    if (layout && nextW === viewW && nextH === viewH && nextDpr === dpr) return false;
    viewW = nextW;
    viewH = nextH;
    dpr = nextDpr;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    layout = buildLayout(viewW, viewH, options.words, seed);
    return true;
  };

  const finish = () => {
    if (formed) return;
    formed = true;
    options.onFormed();
  };

  const draw = () => {
    if (!layout) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${(layout.cell * FONT_SCALE).toFixed(2)}px ${fontFamily}`;

    for (const g of layout.glyphs) {
      const p = easeOutCubic(clamp01((time - g.delay) / g.duration));
      if (p <= 0) continue;
      ctx.globalAlpha = 0.14 + 0.86 * p;
      ctx.fillStyle = g.color;
      ctx.fillText(g.ch, g.sx + (g.x - g.sx) * p, g.sy + (g.y - g.sy) * p);
    }

    // Brilho de chegada, como no buquê.
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#fff";
    for (const g of layout.glyphs) {
      const since = time - g.delay - g.duration;
      if (since < 0 || since >= ARRIVAL_GLOW) continue;
      const k = 1 - since / ARRIVAL_GLOW;
      ctx.globalAlpha = k * k * 0.85;
      ctx.fillText(g.ch, g.x, g.y);
    }

    // A estrela acende quando chega.
    const starOn = clamp01((time - (layout.formationEnd - ARRIVAL_GLOW - 0.2)) / 0.5);
    if (starOn > 0) {
      const { x, y, r } = layout.star;
      const pulse = 0.75 + 0.25 * Math.sin(time * 5);
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
      halo.addColorStop(0, `rgba(255,224,140,${(0.55 * starOn * pulse).toFixed(3)})`);
      halo.addColorStop(1, "rgba(255,224,140,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = halo;
      ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  };

  const tick = (timestamp: number) => {
    if (destroyed) return;
    const dt = last === null ? 0 : Math.min(0.05, (timestamp - last) / 1000);
    last = timestamp;
    time += dt;
    draw();
    if (layout && time >= layout.formationEnd + hold) finish();
    rafId = requestAnimationFrame(tick);
  };

  const observer = new ResizeObserver(() => {
    if (resize()) draw();
  });

  const begin = () => {
    if (destroyed) return;
    resize();
    observer.observe(canvas);
    rafId = requestAnimationFrame(tick);
  };

  // Espera a fonte do site para as letras saírem com o desenho certo (no máximo 600 ms).
  const fontReady = document.fonts?.load(`600 16px ${fontFamily}`).catch(() => undefined);
  Promise.race([fontReady, new Promise((resolve) => setTimeout(resolve, 600))]).then(begin);

  return {
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      observer.disconnect();
    },
    skip: () => {
      if (layout) time = Math.max(time, layout.formationEnd);
      draw();
      finish();
    },
  };
}
