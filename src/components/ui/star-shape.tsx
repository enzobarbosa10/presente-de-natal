/** Pontos de uma estrela de cinco pontas centrada em (cx, cy). */
export function starPoints(cx: number, cy: number, outer: number, inner: number): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
}

interface StarShapeProps {
  className?: string;
  /** Id único para o gradiente quando houver várias estrelas na página. */
  gradientId?: string;
}

/** Estrela dourada com brilho, usada no logotipo, na abertura e no topo da árvore. */
export function StarShape({ className, gradientId = "star-gold" }: StarShapeProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbeec6" />
          <stop offset="55%" stopColor="#e2c482" />
          <stop offset="100%" stopColor="#b8954c" />
        </linearGradient>
      </defs>
      <polygon
        points={starPoints(24, 25, 21, 8.6)}
        fill={`url(#${gradientId})`}
        stroke="#fff6dc"
        strokeOpacity="0.6"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <polygon points={starPoints(24, 25, 9, 3.8)} fill="#fffaf0" opacity="0.55" />
    </svg>
  );
}
