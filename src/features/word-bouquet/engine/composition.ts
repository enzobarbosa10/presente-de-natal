import type { BouquetRegion, BouquetWords } from "../types";
import { rgbToHsv } from "./color";
import { sampleImage, type PixelSource, type SampledCell, type SampleResult } from "./sampling";

/**
 * Construção tipográfica.
 *
 * Transforma as células amostradas em letras (glifos): cada célula recebe uma
 * letra da palavra da sua região e a cor média da célula. Também separa a
 * borboleta da composição principal e pré-calcula as posições inicial e final
 * de cada letra para a animação de entrada — nada disso é refeito por quadro.
 */

export interface Glyph {
  ch: string;
  color: string;
  /** Posição final (centro), em pixels da referência. */
  x: number;
  y: number;
  /** Lado da célula, em pixels da referência (define o tamanho da fonte). */
  size: number;
  region: BouquetRegion;
  /** Posição inicial da animação de entrada, em pixels da referência. */
  sx: number;
  sy: number;
  /** Atraso e duração da animação de entrada, em segundos. */
  delay: number;
  duration: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ButterflyLayout {
  glyphs: Glyph[];
  /** Centro da borboleta (posição de repouso), em pixels da referência. */
  home: { x: number; y: number };
  /** Tamanho de célula da borboleta (mais fino que o da composição principal). */
  cellSize: number;
}

export interface Composition {
  glyphs: Glyph[];
  butterfly: ButterflyLayout | null;
  bounds: Bounds;
  cellSize: number;
  /** Fim da animação de entrada (incluindo o brilho de chegada), em segundos. */
  formationEnd: number;
}

/** Amostras reaproveitáveis entre trocas de palavras (a imagem não é relida). */
export interface ReferenceSamples {
  main: SampledCell[];
  butterfly: { cells: SampledCell[]; home: { x: number; y: number }; cellSize: number } | null;
  cellSize: number;
}

/** Duração do brilho que cada letra emite ao chegar na posição final. */
export const ARRIVAL_GLOW = 0.4;

/** Atraso base por região: o papel e as folhas chegam antes; as flores e a borboleta, depois. */
const REGION_DELAY: Record<BouquetRegion, number> = {
  paper: 0,
  leaf: 0.08,
  light: 0.16,
  rose: 0.2,
  butterfly: 0.3,
};

/** Fração da largura da referência que a borboleta gerada deve ocupar. */
const GENERATED_BUTTERFLY_SPAN = 0.17;

/* -------------------------------------------------------------------------- */
/* Amostragem e separação da borboleta                                        */
/* -------------------------------------------------------------------------- */

/** Maior grupo conectado (vizinhança-4) de células da borboleta. */
function largestButterflyCluster(cells: SampledCell[]): SampledCell[] {
  const blue = cells.filter((cell) => cell.region === "butterfly");
  if (blue.length === 0) return [];
  const byKey = new Map(blue.map((cell) => [`${cell.col},${cell.row}`, cell]));
  const seen = new Set<string>();
  let best: SampledCell[] = [];
  for (const start of blue) {
    const startKey = `${start.col},${start.row}`;
    if (seen.has(startKey)) continue;
    const group: SampledCell[] = [];
    const stack = [start];
    seen.add(startKey);
    while (stack.length > 0) {
      const cell = stack.pop()!;
      group.push(cell);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const key = `${cell.col + dc},${cell.row + dr}`;
        const next = byKey.get(key);
        if (next && !seen.has(key)) {
          seen.add(key);
          stack.push(next);
        }
      }
    }
    if (group.length > best.length) best = group;
  }
  return best;
}

function centroid(cells: SampledCell[]): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const cell of cells) {
    x += cell.x;
    y += cell.y;
  }
  return { x: x / cells.length, y: y / cells.length };
}

export function boundsOf(points: { x: number; y: number }[], pad = 0): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

/**
 * Amostra a referência e separa a borboleta.
 *
 * Se a imagem tiver um grupo de células azuis, ele vira a borboleta animada
 * (reamostrado com células menores, para ficar delicado). Caso contrário, uma
 * borboleta gerada é posicionada no alto, à direita do buquê.
 */
export function sampleReference(
  source: PixelSource,
  cellSize: number,
  fallbackButterfly: () => PixelSource,
): ReferenceSamples & { result: SampleResult } {
  const result = sampleImage(source, { cellSize });
  const fineSize = cellSize * 0.85;
  const cluster = largestButterflyCluster(result.cells);
  const maxSpan = source.width * 0.35;

  if (cluster.length >= 8) {
    const box = boundsOf(cluster, cellSize);
    if (box.maxX - box.minX <= maxSpan) {
      const clusterSet = new Set(cluster);
      const fine = sampleImage(source, {
        cellSize: fineSize,
        mode: result.mode,
        region: {
          x: Math.max(0, box.minX),
          y: Math.max(0, box.minY),
          width: Math.min(source.width, box.maxX) - Math.max(0, box.minX),
          height: Math.min(source.height, box.maxY) - Math.max(0, box.minY),
        },
      }).cells.filter((cell) => cell.region === "butterfly");
      if (fine.length >= 8) {
        return {
          result,
          cellSize,
          main: result.cells.filter((cell) => !clusterSet.has(cell)),
          butterfly: { cells: fine, home: centroid(fine), cellSize: fineSize },
        };
      }
    }
  }

  // Borboleta gerada, reposicionada e reescalada para o espaço da referência.
  const generated = fallbackButterfly();
  const raw = sampleImage(generated, { cellSize: fineSize * 0.75 }).cells.filter(
    (cell) => cell.region === "butterfly",
  );
  if (raw.length === 0) return { result, cellSize, main: result.cells, butterfly: null };
  const rawBox = boundsOf(raw);
  const scale = (source.width * GENERATED_BUTTERFLY_SPAN) / Math.max(1, rawBox.maxX - rawBox.minX);
  const rawCenter = centroid(raw);
  const mainBox = boundsOf(result.cells.length > 0 ? result.cells : [{ x: 0, y: 0 }]);
  const home = {
    x: mainBox.maxX - (mainBox.maxX - mainBox.minX) * 0.08,
    y: mainBox.minY + (mainBox.maxY - mainBox.minY) * 0.04,
  };
  const cells = raw.map((cell) => ({
    ...cell,
    x: home.x + (cell.x - rawCenter.x) * scale,
    y: home.y + (cell.y - rawCenter.y) * scale,
  }));
  return { result, cellSize, main: result.cells, butterfly: { cells, home, cellSize: fineSize * 0.75 * scale } };
}

/* -------------------------------------------------------------------------- */
/* Letras                                                                     */
/* -------------------------------------------------------------------------- */

/** Piso de brilho para as letras continuarem legíveis sobre o fundo preto. */
const MIN_DISPLAY_VALUE = 0.4;

function displayColor(r: number, g: number, b: number): string {
  const { v } = rgbToHsv(r, g, b);
  if (v > 0 && v < MIN_DISPLAY_VALUE) {
    const k = MIN_DISPLAY_VALUE / v;
    r = Math.min(255, Math.round(r * k));
    g = Math.min(255, Math.round(g * k));
    b = Math.min(255, Math.round(b * k));
  }
  return `rgb(${r},${g},${b})`;
}

/**
 * Sequência de caracteres de uma palavra. Palavras com 3+ caracteres ganham um
 * espaço separador ("rose rose rose"); palavras curtas são repetidas sem
 * espaço para a região não ficar rala.
 */
function wordChars(word: string): string[] {
  const chars = Array.from(word);
  return chars.length >= 3 ? [...chars, " "] : chars;
}

function lettersFor(cells: SampledCell[], word: string, size: number): Omit<Glyph, "sx" | "sy" | "delay" | "duration">[] {
  const chars = wordChars(word);
  const glyphs: Omit<Glyph, "sx" | "sy" | "delay" | "duration">[] = [];
  for (const cell of cells) {
    // A palavra continua ciclicamente na linha e desloca um caractere a cada
    // linha, como em "rose rose" / "ose rose r" / "se rose ro".
    const ch = chars[(cell.col + cell.row) % chars.length];
    if (ch === " ") continue;
    glyphs.push({ ch, color: displayColor(cell.r, cell.g, cell.b), x: cell.x, y: cell.y, size, region: cell.region });
  }
  return glyphs;
}

/** Posições iniciais e tempos da animação de entrada. */
function withFormation(
  glyphs: Omit<Glyph, "sx" | "sy" | "delay" | "duration">[],
  bounds: Bounds,
  random: () => number,
): Glyph[] {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  const diagonal = Math.hypot(w, h);
  return glyphs.map((glyph) => {
    let sx: number;
    let sy: number;
    if (random() < 0.3) {
      // Começa fora do quadro.
      const angle = random() * Math.PI * 2;
      const distance = diagonal * (0.7 + random() * 0.5);
      sx = cx + Math.cos(angle) * distance;
      sy = cy + Math.sin(angle) * distance;
    } else {
      // Espalhada em volta da composição.
      sx = bounds.minX - w * 0.3 + random() * w * 1.6;
      sy = bounds.minY - h * 0.2 + random() * h * 1.4;
    }
    return {
      ...glyph,
      sx,
      sy,
      delay: REGION_DELAY[glyph.region] + random() * 0.42,
      duration: 1.55 + random() * 0.25,
    };
  });
}

export function buildComposition(
  samples: ReferenceSamples,
  words: BouquetWords,
  random: () => number = Math.random,
): Composition {
  const main = samples.main.length > 0 ? samples.main : [];
  const mainLetters: Omit<Glyph, "sx" | "sy" | "delay" | "duration">[] = [];
  // Agrupa por região para cada uma usar a própria palavra.
  const byRegion = new Map<BouquetRegion, SampledCell[]>();
  for (const cell of main) {
    const list = byRegion.get(cell.region);
    if (list) list.push(cell);
    else byRegion.set(cell.region, [cell]);
  }
  for (const [region, cells] of byRegion) mainLetters.push(...lettersFor(cells, words[region], samples.cellSize));

  const butterflyLetters = samples.butterfly
    ? lettersFor(samples.butterfly.cells, words.butterfly, samples.butterfly.cellSize).map((g) => ({
        ...g,
        region: "butterfly" as const,
      }))
    : [];

  const bounds = boundsOf(mainLetters.length > 0 ? mainLetters : [{ x: 0, y: 0 }], samples.cellSize / 2);
  const glyphs = withFormation(mainLetters, bounds, random);
  const butterflyGlyphs = withFormation(butterflyLetters, bounds, random);

  let formationEnd = 0;
  for (const g of glyphs) formationEnd = Math.max(formationEnd, g.delay + g.duration);
  for (const g of butterflyGlyphs) formationEnd = Math.max(formationEnd, g.delay + g.duration);

  return {
    glyphs,
    butterfly: samples.butterfly
      ? { glyphs: butterflyGlyphs, home: samples.butterfly.home, cellSize: samples.butterfly.cellSize }
      : null,
    bounds,
    cellSize: samples.cellSize,
    formationEnd: formationEnd + ARRIVAL_GLOW,
  };
}
