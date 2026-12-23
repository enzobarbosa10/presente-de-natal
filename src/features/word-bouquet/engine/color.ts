import type { BouquetRegion } from "../types";

/**
 * Cor e classificação por região.
 *
 * Este módulo não sabe nada de canvas nem de animação: recebe uma cor e diz a
 * que região do buquê ela pertence. Assim é possível ajustar os critérios (ou
 * testá-los) sem tocar na renderização.
 */

export interface Hsv {
  /** Matiz em graus, 0–360. */
  h: number;
  /** Saturação, 0–1. */
  s: number;
  /** Valor (brilho), 0–1. */
  v: number;
}

export function rgbToHsv(r: number, g: number, b: number): Hsv {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
    else h = 60 * ((rn - gn) / delta + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

/** Intervalo fechado [mín, máx]. Para matiz, mín > máx indica que o intervalo passa pelo 0° (ex.: [330, 15]). */
export type Range = readonly [number, number];

export interface ClassificationRule {
  region: BouquetRegion;
  hue: Range;
  sat: Range;
  val: Range;
  /** Comentário exibido apenas para quem for ajustar as regras. */
  note?: string;
}

/**
 * Regras padrão, avaliadas EM ORDEM — a primeira que casar vence.
 * Matiz em graus (0 vermelho, 60 amarelo, 120 verde, 180 ciano, 240 azul, 300 magenta).
 *
 * | Região    | Matiz          | Saturação  | Valor      | Observação                                 |
 * |-----------|----------------|------------|------------|--------------------------------------------|
 * | butterfly | 185°–255°      | ≥ 0,28     | ≥ 0,10     | Azuis e cianos (borboleta morpho)          |
 * | leaf      | 65°–175°       | ≥ 0,18     | ≥ 0,08     | Verdes-amarelados a verdes-azulados        |
 * | light     | qualquer       | ≤ 0,20     | ≥ 0,62     | Brancos, cremes, rosa-bebê                 |
 * | light     | 42°–65°        | ≥ 0,45     | ≥ 0,85     | Amarelos vivos (miolos, flores amarelas)   |
 * | rose      | 285°–14° (0°)  | ≥ 0,22     | ≥ 0,08     | Magentas, rosas e vermelhos                |
 * | paper     | 14°–55°        | 0,08–0,80  | ≥ 0,12     | Laranjas queimados, marrons, beges, kraft  |
 *
 * Cores que não casam com nenhuma regra caem em `fallbackRegion`.
 */
export const DEFAULT_CLASSIFICATION_RULES: readonly ClassificationRule[] = [
  { region: "butterfly", hue: [185, 255], sat: [0.28, 1], val: [0.1, 1], note: "azuis" },
  { region: "leaf", hue: [65, 175], sat: [0.18, 1], val: [0.08, 1], note: "verdes" },
  { region: "light", hue: [0, 360], sat: [0, 0.2], val: [0.62, 1], note: "claros pouco saturados" },
  { region: "light", hue: [42, 65], sat: [0.45, 1], val: [0.85, 1], note: "amarelos vivos" },
  { region: "rose", hue: [285, 14], sat: [0.22, 1], val: [0.08, 1], note: "rosas e vermelhos" },
  { region: "paper", hue: [14, 55], sat: [0.08, 0.8], val: [0.12, 1], note: "marrons e beges" },
];

function inRange(value: number, [min, max]: Range): boolean {
  return value >= min && value <= max;
}

function inHue(h: number, [min, max]: Range): boolean {
  return min <= max ? h >= min && h <= max : h >= min || h <= max;
}

/** Região para cores que nenhuma regra cobriu (cinzas escuros, roxos, laranjas vivos...). */
export function fallbackRegion({ h, s, v }: Hsv): BouquetRegion {
  if (s < 0.2) return v >= 0.45 ? "light" : "paper";
  if (h >= 255 && h < 285) return "rose"; // roxos/lilases: tratados como flores coloridas
  if (h >= 175 && h < 185) return "butterfly";
  if (h >= 55 && h < 65) return "light";
  return "paper";
}

export function classifyHsv(hsv: Hsv, rules: readonly ClassificationRule[] = DEFAULT_CLASSIFICATION_RULES): BouquetRegion {
  for (const rule of rules) {
    if (inHue(hsv.h, rule.hue) && inRange(hsv.s, rule.sat) && inRange(hsv.v, rule.val)) return rule.region;
  }
  return fallbackRegion(hsv);
}

export function classifyRgb(
  r: number,
  g: number,
  b: number,
  rules: readonly ClassificationRule[] = DEFAULT_CLASSIFICATION_RULES,
): BouquetRegion {
  return classifyHsv(rgbToHsv(r, g, b), rules);
}

/**
 * Critérios para separar o buquê do fundo (usados na amostragem).
 *
 * - Fundo transparente: usa o canal alfa.
 * - Fundo escuro: um pixel é buquê se tiver brilho suficiente OU, mesmo
 *   escuro, saturação alta — assim sombras de pétalas vermelhas profundas
 *   não são descartadas como se fossem fundo.
 * - Fundo claro/colorido: distância de cor em relação ao fundo estimado.
 */
export interface ForegroundCriteria {
  /** Alfa mínimo (0–255) para um pixel contar em imagens transparentes. */
  alphaMin: number;
  /** Fundo escuro: brilho mínimo para qualquer pixel. */
  darkValueMin: number;
  /** Fundo escuro: pixels mais escuros que `darkValueMin` contam se saturação ≥ este valor... */
  darkSaturatedMin: number;
  /** ...e brilho ≥ este valor. */
  darkSaturatedValueMin: number;
  /** Fundo claro: distância RGB mínima em relação à cor do fundo. */
  contrastDistanceMin: number;
  /** Fração mínima de pixels de buquê para a célula ser considerada válida. */
  cellCoverageMin: number;
}

export const DEFAULT_FOREGROUND_CRITERIA: ForegroundCriteria = {
  alphaMin: 96,
  darkValueMin: 0.16,
  darkSaturatedMin: 0.45,
  darkSaturatedValueMin: 0.08,
  contrastDistanceMin: 52,
  cellCoverageMin: 0.38,
};
