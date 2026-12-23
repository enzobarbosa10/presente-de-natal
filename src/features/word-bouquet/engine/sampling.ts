import type { BouquetRegion } from "../types";
import {
  classifyRgb,
  DEFAULT_CLASSIFICATION_RULES,
  DEFAULT_FOREGROUND_CRITERIA,
  rgbToHsv,
  type ClassificationRule,
  type ForegroundCriteria,
} from "./color";

/**
 * Amostragem da imagem de referência em células.
 *
 * Roda UMA vez por imagem/tamanho de célula (nunca dentro da animação):
 * lê os pixels, divide em células, calcula a cor média apenas dos pixels que
 * pertencem ao buquê e classifica cada célula por cor.
 */

export interface PixelSource {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface SampledCell {
  col: number;
  row: number;
  /** Centro da célula, em pixels da imagem de referência. */
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  /** Fração de pixels da célula que pertencem ao buquê (0–1). */
  coverage: number;
  region: BouquetRegion;
}

export type BackgroundMode = "alpha" | "dark" | "contrast";

export interface SampleResult {
  cells: SampledCell[];
  cellSize: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
  mode: BackgroundMode;
}

export interface SampleOptions {
  cellSize: number;
  /** Recorte opcional (em pixels da referência) — usado para reamostrar a borboleta com mais detalhe. */
  region?: { x: number; y: number; width: number; height: number };
  criteria?: ForegroundCriteria;
  rules?: readonly ClassificationRule[];
  /** Força o modo de fundo (útil ao reamostrar um recorte da mesma imagem). */
  mode?: BackgroundMode;
}

/** Detecta como separar fundo e buquê: transparência ou cor da borda. */
export function detectBackground(source: PixelSource): { mode: BackgroundMode; bg: [number, number, number] } {
  const { width, height, data } = source;
  let translucent = 0;
  const total = width * height;
  const step = Math.max(1, Math.floor(total / 40_000));
  let sampled = 0;
  for (let i = 0; i < total; i += step) {
    sampled++;
    if (data[i * 4 + 3] < 250) translucent++;
  }
  if (translucent / sampled > 0.01) return { mode: "alpha", bg: [0, 0, 0] };

  // Fundo opaco: mediana dos pixels da borda.
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const push = (x: number, y: number) => {
    const o = (y * width + x) * 4;
    rs.push(data[o]);
    gs.push(data[o + 1]);
    bs.push(data[o + 2]);
  };
  const edgeStep = Math.max(1, Math.floor((width + height) / 400));
  for (let x = 0; x < width; x += edgeStep) {
    push(x, 0);
    push(x, height - 1);
  }
  for (let y = 0; y < height; y += edgeStep) {
    push(0, y);
    push(width - 1, y);
  }
  const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1] ?? 0;
  const bg: [number, number, number] = [median(rs), median(gs), median(bs)];
  const { v } = rgbToHsv(bg[0], bg[1], bg[2]);
  return { mode: v <= 0.22 ? "dark" : "contrast", bg };
}

export function sampleImage(source: PixelSource, options: SampleOptions): SampleResult {
  const criteria = options.criteria ?? DEFAULT_FOREGROUND_CRITERIA;
  const rules = options.rules ?? DEFAULT_CLASSIFICATION_RULES;
  const detected = detectBackground(source);
  const mode = options.mode ?? detected.mode;
  const [bgR, bgG, bgB] = detected.bg;
  const { data, width } = source;

  const area = options.region ?? { x: 0, y: 0, width: source.width, height: source.height };
  const cell = options.cellSize;
  const cols = Math.floor(area.width / cell);
  const rows = Math.floor(area.height / cell);
  const contrastSq = criteria.contrastDistanceMin * criteria.contrastDistanceMin;
  const cells: SampledCell[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = Math.floor(area.x + col * cell);
      const y0 = Math.floor(area.y + row * cell);
      const x1 = Math.min(source.width, Math.floor(area.x + (col + 1) * cell));
      const y1 = Math.min(source.height, Math.floor(area.y + (row + 1) * cell));
      let count = 0;
      let fg = 0;
      let weight = 0;
      let sr = 0;
      let sg = 0;
      let sb = 0;

      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const o = (y * width + x) * 4;
          const r = data[o];
          const g = data[o + 1];
          const b = data[o + 2];
          const a = data[o + 3];
          count++;
          let w = 0;
          if (mode === "alpha") {
            if (a >= criteria.alphaMin) w = a / 255;
          } else if (mode === "dark") {
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const v = max / 255;
            const s = max === 0 ? 0 : (max - min) / max;
            if (v >= criteria.darkValueMin || (s >= criteria.darkSaturatedMin && v >= criteria.darkSaturatedValueMin)) w = 1;
          } else {
            const dr = r - bgR;
            const dg = g - bgG;
            const db = b - bgB;
            if (dr * dr + dg * dg + db * db >= contrastSq) w = 1;
          }
          if (w > 0) {
            fg++;
            weight += w;
            sr += r * w;
            sg += g * w;
            sb += b * w;
          }
        }
      }

      if (count === 0 || weight === 0) continue;
      const coverage = fg / count;
      if (coverage < criteria.cellCoverageMin) continue;
      const r = Math.round(sr / weight);
      const g = Math.round(sg / weight);
      const b = Math.round(sb / weight);
      cells.push({
        col,
        row,
        x: area.x + (col + 0.5) * cell,
        y: area.y + (row + 0.5) * cell,
        r,
        g,
        b,
        coverage,
        region: classifyRgb(r, g, b, rules),
      });
    }
  }

  return { cells, cellSize: cell, cols, rows, width: source.width, height: source.height, mode };
}
