/**
 * Geometria da árvore, num sistema de coordenadas fixo de 300 × 400
 * (o mesmo viewBox do SVG). As bolas de foto são posicionadas em
 * porcentagem desse espaço, então a árvore escala sem sobreposição.
 *
 * Os encaixes foram calculados para que, com diâmetro de 14% da largura,
 * nenhuma bola se sobreponha a outra e todas fiquem dentro da copa.
 */

export const TREE_VIEWBOX = { width: 300, height: 400 } as const;
export const ORNAMENT_SIZE_PERCENT = 14;
export const STAR_CENTER = { x: 150, y: 30 } as const;

export interface Point {
  x: number;
  y: number;
}

/** 12 encaixes em 5 fileiras (de cima para baixo, da esquerda para a direita). */
export const ORNAMENT_SLOTS: readonly Point[] = [
  { x: 150, y: 112 },
  { x: 123, y: 160 },
  { x: 177, y: 160 },
  { x: 102, y: 208 },
  { x: 150, y: 208 },
  { x: 198, y: 208 },
  { x: 96, y: 256 },
  { x: 150, y: 256 },
  { x: 204, y: 256 },
  { x: 78, y: 304 },
  { x: 150, y: 304 },
  { x: 222, y: 304 },
];

/**
 * Quais encaixes usar para cada quantidade de fotos, escolhidos para que a
 * árvore fique equilibrada visualmente com qualquer número de lembranças.
 */
const SLOT_PRESETS: Record<number, readonly number[]> = {
  1: [4],
  2: [3, 8],
  3: [4, 6, 8],
  4: [1, 2, 6, 8],
  5: [0, 3, 5, 9, 11],
  6: [1, 2, 4, 6, 8, 10],
  7: [0, 1, 2, 4, 6, 8, 10],
  8: [0, 1, 2, 4, 6, 8, 9, 11],
  9: [0, 1, 2, 3, 5, 7, 9, 10, 11],
  10: [0, 1, 2, 3, 4, 5, 6, 8, 9, 11],
  11: [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11],
  12: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export function slotsFor(count: number): Point[] {
  const preset = SLOT_PRESETS[Math.min(12, Math.max(0, count))] ?? [];
  return preset.map((index) => ORNAMENT_SLOTS[index]);
}

export function toPercent(point: Point): { left: string; top: string } {
  return {
    left: `${(point.x / TREE_VIEWBOX.width) * 100}%`,
    top: `${(point.y / TREE_VIEWBOX.height) * 100}%`,
  };
}

interface Tier {
  top: number;
  bottom: number;
  halfWidth: number;
  scallops: number;
}

/** Camadas da copa, desenhadas de trás (maior) para a frente (menor). */
export const TREE_TIERS: readonly Tier[] = [
  { top: 150, bottom: 336, halfWidth: 142, scallops: 7 },
  { top: 80, bottom: 240, halfWidth: 102, scallops: 5 },
  { top: 34, bottom: 150, halfWidth: 62, scallops: 3 },
];

/** Caminho SVG de uma camada com laterais suaves e base ondulada. */
export function tierPath({ top, bottom, halfWidth, scallops }: Tier): string {
  const n = (value: number) => Number(value.toFixed(2));
  const cx = 150;
  const height = bottom - top;
  const right = cx + halfWidth;
  const segment = (halfWidth * 2) / scallops;
  let d = `M ${cx} ${top} `;
  d += `Q ${n(cx + halfWidth * 0.42)} ${n(top + height * 0.55)} ${right} ${bottom} `;
  for (let i = 0; i < scallops; i++) {
    const x1 = right - segment * i;
    d += `Q ${n(x1 - segment / 2)} ${bottom + 11} ${n(x1 - segment)} ${bottom} `;
  }
  d += `Q ${n(cx - halfWidth * 0.42)} ${n(top + height * 0.55)} ${cx} ${top} Z`;
  return d;
}

interface Garland {
  from: Point;
  control: Point;
  to: Point;
  bulbs: number;
}

/** Fios de luz que atravessam a copa, levemente caídos como um varal. */
export const GARLANDS: readonly Garland[] = [
  { from: { x: 116, y: 126 }, control: { x: 150, y: 150 }, to: { x: 188, y: 136 }, bulbs: 5 },
  { from: { x: 92, y: 186 }, control: { x: 150, y: 206 }, to: { x: 212, y: 176 }, bulbs: 7 },
  { from: { x: 70, y: 232 }, control: { x: 150, y: 254 }, to: { x: 232, y: 226 }, bulbs: 9 },
  { from: { x: 60, y: 282 }, control: { x: 150, y: 302 }, to: { x: 244, y: 276 }, bulbs: 10 },
  { from: { x: 34, y: 326 }, control: { x: 150, y: 348 }, to: { x: 266, y: 320 }, bulbs: 12 },
];

export function quadraticPoint(g: Garland, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * g.from.x + 2 * u * t * g.control.x + t * t * g.to.x,
    y: u * u * g.from.y + 2 * u * t * g.control.y + t * t * g.to.y,
  };
}

export const BULB_COLORS = ["#ffd88a", "#fff1d0", "#ef8a7f", "#f5b85b", "#ffe6a8"] as const;

/** Bolinhas decorativas fixas (sem foto) que completam a árvore. */
export const DECOR_BALLS: readonly (Point & { r: number; color: "berry" | "gold" })[] = [
  { x: 128, y: 140, r: 6, color: "berry" },
  { x: 174, y: 120, r: 5, color: "gold" },
  { x: 82, y: 230, r: 7, color: "gold" },
  { x: 218, y: 234, r: 7, color: "berry" },
  { x: 122, y: 282, r: 6, color: "berry" },
  { x: 178, y: 284, r: 6, color: "gold" },
  { x: 112, y: 326, r: 7, color: "gold" },
  { x: 190, y: 326, r: 7, color: "berry" },
  { x: 50, y: 330, r: 6, color: "berry" },
  { x: 252, y: 328, r: 6, color: "gold" },
  { x: 150, y: 176, r: 5, color: "gold" },
];
