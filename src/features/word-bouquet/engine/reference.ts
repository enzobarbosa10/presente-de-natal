import type { PixelSource } from "./sampling";
import { createRandom } from "./random";

/**
 * Imagem de referência do buquê.
 *
 * 1. Tenta carregar a imagem local (public/images/buque.png).
 * 2. Se ela não existir ou for inválida, desenha uma composição original
 *    em canvas: rosas, flores claras, folhas, cone de papel e borboleta.
 *
 * O resultado é sempre um `PixelSource` pronto para a amostragem.
 */

/** Área alvo (em pixels) da referência rasterizada: controla a densidade de letras. */
const TARGET_AREA = 420 * 640;
const MAX_SIDE = 780;

export const GENERATED_SIZE = { width: 420, height: 640 } as const;

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D indisponível.");
  return ctx;
}

function readPixels(canvas: HTMLCanvasElement): PixelSource {
  const ctx = context2d(canvas);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: image.width, height: image.height, data: image.data };
}

/** Carrega a imagem; resolve null se não existir, falhar ou estiver vazia. */
export function loadReferenceImage(src: string, timeoutMs = 6000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (value: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    img.decoding = "async";
    img.onload = () => finish(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

/** Redimensiona a imagem para a área de amostragem, preservando a proporção e a transparência. */
export function rasterizeImage(img: HTMLImageElement): PixelSource | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  let scale = Math.sqrt(TARGET_AREA / (w * h));
  scale = Math.min(scale, MAX_SIDE / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));
  const canvas = createCanvas(width, height);
  const ctx = context2d(canvas);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);
  try {
    return readPixels(canvas);
  } catch {
    // Canvas "contaminado" (imagem de outra origem) ou falha de leitura.
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Composição gerada                                                          */
/* -------------------------------------------------------------------------- */

type Ctx = CanvasRenderingContext2D;

/** Forma de pétala/folha pontuda, com base na origem e ponta em (length, 0). */
function pointedPath(ctx: Ctx, length: number, width: number, bulge = 0.5) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length * bulge * 0.6, -width, length * (0.4 + bulge * 0.5), -width * 0.9, length, 0);
  ctx.bezierCurveTo(length * (0.4 + bulge * 0.5), width * 0.9, length * bulge * 0.6, width, 0, 0);
  ctx.closePath();
}

function drawLeaf(ctx: Ctx, x: number, y: number, angle: number, length: number, width: number, colors: [string, string]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const gradient = ctx.createLinearGradient(0, -width, 0, width);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  pointedPath(ctx, length, width);
  ctx.fillStyle = gradient;
  ctx.fill();
  // Nervura central.
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.quadraticCurveTo(length * 0.5, -width * 0.12, length * 0.92, 0);
  ctx.strokeStyle = "rgba(170, 225, 160, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

interface RosePalette {
  base: string;
  light: string;
  dark: string;
  deep: string;
}

const ROSE_PALETTES: RosePalette[] = [
  { base: "#ec2f4f", light: "#ff8a98", dark: "#a8143a", deep: "#760b27" }, // vermelha
  { base: "#f7679b", light: "#ffc0d6", dark: "#c73a6c", deep: "#8f1d47" }, // rosa
  { base: "#d81e48", light: "#ff6f8a", dark: "#930f31", deep: "#640820" }, // carmim
  { base: "#ff8fb0", light: "#ffd3e0", dark: "#d4567c", deep: "#9c2c52" }, // rosa claro
  { base: "#f2546a", light: "#ffa3a6", dark: "#b52641", deep: "#7c152b" }, // coral
];

function drawRose(ctx: Ctx, x: number, y: number, r: number, palette: RosePalette, rand: () => number) {
  const rotation = rand() * Math.PI * 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "rgba(70, 0, 20, 0.5)";
  ctx.shadowBlur = r * 0.3;

  // Base: disco com gradiente para dar volume.
  const base = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
  base.addColorStop(0, palette.light);
  base.addColorStop(0.55, palette.base);
  base.addColorStop(1, palette.dark);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Pétalas externas sobrepostas.
  const outer = 6;
  for (let i = 0; i < outer; i++) {
    const a = rotation + (i / outer) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(r * 0.42, 0);
    const g = ctx.createRadialGradient(-r * 0.2, 0, r * 0.05, 0, 0, r * 0.6);
    g.addColorStop(0, palette.light);
    g.addColorStop(0.6, palette.base);
    g.addColorStop(1, palette.dark);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.52, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = palette.deep;
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.stroke();
    ctx.restore();
  }

  // Pétalas internas.
  const inner = 5;
  for (let i = 0; i < inner; i++) {
    const a = rotation + 0.5 + (i / inner) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(r * 0.2, 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.32, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fillStyle = palette.base;
    ctx.fill();
    ctx.strokeStyle = palette.dark;
    ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.stroke();
    ctx.restore();
  }

  // Miolo em espiral.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = palette.dark;
  ctx.fill();
  ctx.beginPath();
  for (let t = 0; t < Math.PI * 5; t += 0.2) {
    const rr = r * 0.03 + (t / (Math.PI * 5)) * r * 0.22;
    const px = Math.cos(t + rotation) * rr;
    const py = Math.sin(t + rotation) * rr;
    if (t === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = palette.light;
  ctx.lineWidth = Math.max(1.2, r * 0.05);
  ctx.stroke();
  ctx.restore();
}

interface BloomPalette {
  petal: string;
  tip: string;
  edge: string;
  center: string;
}

const BLOOM_PALETTES: BloomPalette[] = [
  { petal: "#fbf6ee", tip: "#efe2d4", edge: "#d9c7b8", center: "#f3cf63" }, // creme
  { petal: "#fff9f6", tip: "#f4e1e4", edge: "#dcc2c6", center: "#f6d56f" }, // rosa-bebê
  { petal: "#f7f3ea", tip: "#e9e3d2", edge: "#cfc7b4", center: "#efc85a" }, // marfim
];

function drawBloom(ctx: Ctx, x: number, y: number, r: number, palette: BloomPalette, rand: () => number) {
  const rotation = rand() * Math.PI * 2;
  const petals = 6;
  ctx.save();
  ctx.translate(x, y);
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < petals; i++) {
      const a = rotation + (i / petals) * Math.PI * 2 + layer * (Math.PI / petals);
      const length = r * (layer === 0 ? 1.05 : 0.8);
      ctx.save();
      ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, length, 0);
      g.addColorStop(0, palette.petal);
      g.addColorStop(0.75, palette.petal);
      g.addColorStop(1, palette.tip);
      pointedPath(ctx, length, r * 0.3, 0.45);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = palette.edge;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }
  // Miolo.
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = palette.center;
  ctx.fill();
  ctx.restore();
}

function drawStems(ctx: Ctx) {
  ctx.save();
  ctx.lineCap = "round";
  const stems: [number, number, number, number][] = [
    [204, 580, 190, 636],
    [210, 580, 209, 638],
    [216, 580, 229, 634],
  ];
  for (const [x0, y0, x1, y1] of stems) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = "#3d8a52";
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCone(ctx: Ctx) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = -6;

  // Aba esquerda.
  const left = ctx.createLinearGradient(60, 0, 260, 0);
  left.addColorStop(0, "#e8d0a6");
  left.addColorStop(0.6, "#d4b07c");
  left.addColorStop(1, "#b88d5a");
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(58, 398);
  ctx.quadraticCurveTo(150, 430, 268, 418);
  ctx.lineTo(214, 608);
  ctx.lineTo(198, 612);
  ctx.closePath();
  ctx.fill();

  // Aba direita, por cima.
  const right = ctx.createLinearGradient(380, 0, 170, 0);
  right.addColorStop(0, "#d9b98a");
  right.addColorStop(0.5, "#c59b66");
  right.addColorStop(1, "#a97c4b");
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(364, 392);
  ctx.quadraticCurveTo(282, 436, 156, 428);
  ctx.lineTo(202, 612);
  ctx.lineTo(218, 608);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Dobras.
  ctx.save();
  ctx.strokeStyle = "rgba(120, 82, 46, 0.7)";
  ctx.lineWidth = 2.5;
  const folds: [number, number, number, number][] = [
    [118, 420, 200, 604],
    [300, 418, 212, 604],
    [238, 434, 208, 606],
  ];
  for (const [x0, y0, x1, y1] of folds) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // Barra clara na borda superior das abas.
  ctx.strokeStyle = "rgba(245, 226, 190, 0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(364, 392);
  ctx.quadraticCurveTo(282, 436, 156, 428);
  ctx.stroke();

  // Laço de barbante.
  ctx.fillStyle = "#7f5130";
  ctx.beginPath();
  ctx.moveTo(178, 530);
  ctx.lineTo(242, 530);
  ctx.lineTo(237, 546);
  ctx.lineTo(183, 546);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Borboleta centrada na origem; `size` é a meia envergadura. */
function drawButterflyShape(ctx: Ctx, x: number, y: number, size: number, tilt = -0.25) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const wing = (sx: number) => {
    const g = ctx.createRadialGradient(sx * size * 0.15, -size * 0.1, size * 0.05, sx * size * 0.4, -size * 0.2, size);
    g.addColorStop(0, "#7fe0ff");
    g.addColorStop(0.45, "#2f8cff");
    g.addColorStop(1, "#173fb8");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#0d1f63";
    ctx.lineWidth = Math.max(2, size * 0.07);
    // Asa superior.
    ctx.beginPath();
    ctx.ellipse(sx * size * 0.5, -size * 0.28, size * 0.55, size * 0.42, sx * -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Asa inferior.
    ctx.beginPath();
    ctx.ellipse(sx * size * 0.36, size * 0.3, size * 0.36, size * 0.3, sx * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  wing(-1);
  wing(1);
  // Corpo.
  ctx.fillStyle = "#14215a";
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.08, size * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Composição original de buquê, desenhada sobre fundo preto. Sempre igual (semente fixa). */
export function generateBouquetReference(): PixelSource {
  const { width, height } = GENERATED_SIZE;
  const canvas = createCanvas(width, height);
  const ctx = context2d(canvas);
  const rand = createRandom(1402);

  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);

  // Folhas irradiando do centro do arranjo, atrás das flores.
  const leafColors: [string, string][] = [
    ["#56b86c", "#2a6e43"],
    ["#43a05e", "#1f5a38"],
    ["#66c97a", "#327c4a"],
  ];
  const leafAngles = [-176, -156, -134, -112, -68, -46, -24, -4, 168, 12];
  leafAngles.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const baseX = 210 + Math.cos(a) * 108;
    const baseY = 236 + Math.sin(a) * 102;
    drawLeaf(ctx, baseX, baseY, a, 80 + rand() * 30, 22 + rand() * 6, leafColors[i % leafColors.length]);
  });

  // Flores: [tipo, x, y, raio]; desenhadas de trás (topo) para frente (baixo).
  const flowers: ["rose" | "bloom", number, number, number][] = [
    ["bloom", 210, 86, 34],
    ["bloom", 122, 124, 32],
    ["bloom", 300, 120, 33],
    ["rose", 166, 150, 38],
    ["rose", 256, 146, 40],
    ["bloom", 58, 212, 30],
    ["bloom", 362, 206, 30],
    ["rose", 102, 210, 40],
    ["rose", 318, 204, 41],
    ["rose", 210, 214, 50],
    ["bloom", 150, 274, 30],
    ["bloom", 272, 270, 30],
    ["rose", 104, 300, 40],
    ["rose", 316, 296, 40],
    ["rose", 210, 298, 46],
    ["bloom", 54, 296, 24],
    ["bloom", 366, 290, 24],
    ["rose", 158, 352, 34],
    ["rose", 264, 350, 34],
    ["bloom", 210, 374, 28],
  ];
  flowers.sort((a, b) => a[2] - b[2]);
  let roseIndex = 0;
  let bloomIndex = 0;
  for (const [type, x, y, r] of flowers) {
    if (type === "rose") drawRose(ctx, x, y, r, ROSE_PALETTES[roseIndex++ % ROSE_PALETTES.length], rand);
    else drawBloom(ctx, x, y, r, BLOOM_PALETTES[bloomIndex++ % BLOOM_PALETTES.length], rand);
  }

  // Folhas pequenas na frente, entre as flores e o papel.
  drawLeaf(ctx, 120, 388, (160 * Math.PI) / 180, 58, 15, leafColors[0]);
  drawLeaf(ctx, 300, 384, (20 * Math.PI) / 180, 58, 15, leafColors[2]);

  drawStems(ctx);
  drawCone(ctx);

  drawButterflyShape(ctx, 368, 52, 44);

  return readPixels(canvas);
}

/** Borboleta isolada, usada quando a imagem de referência não tem uma. */
export function generateButterflyReference(): PixelSource {
  const canvas = createCanvas(140, 110);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawButterflyShape(ctx, 70, 55, 46, 0);
  return readPixels(canvas);
}
