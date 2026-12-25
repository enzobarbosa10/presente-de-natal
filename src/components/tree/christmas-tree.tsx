import type { CSSProperties, ReactNode } from "react";
import { BlobImage } from "@/components/ui/blob-image";
import { starPoints } from "@/components/ui/star-shape";
import {
  BULB_COLORS,
  DECOR_BALLS,
  GARLANDS,
  ORNAMENT_SIZE_PERCENT,
  STAR_CENTER,
  TREE_TIERS,
  quadraticPoint,
  slotsFor,
  tierPath,
  toPercent,
} from "./tree-layout";

export interface TreeOrnament {
  id: string;
  /** Texto usado no rótulo acessível ("Abrir lembrança: …"). */
  label: string;
  imageUrl?: string;
  /** Arte ilustrativa usada quando não há foto (ex.: demonstração da landing). */
  art?: ReactNode;
}

interface ChristmasTreeProps {
  ornaments: readonly TreeOrnament[];
  lit: boolean;
  /** Quando definido, as bolas viram botões. Sem ele, a árvore é apenas ilustrativa. */
  onOrnamentSelect?: (index: number) => void;
  onStarSelect?: () => void;
  starLabel?: string;
  /** Prefixo para ids de gradientes SVG quando há mais de uma árvore na página. */
  idPrefix?: string;
  className?: string;
}

/** Pré-computa as lâmpadas uma vez: geometria fixa, igual no servidor e no navegador. */
const BULBS = GARLANDS.flatMap((garland, garlandIndex) =>
  Array.from({ length: garland.bulbs }, (_, i) => {
    const t = (i + 0.5) / garland.bulbs;
    return { ...quadraticPoint(garland, t), key: `${garlandIndex}-${i}` };
  }),
).map((bulb, index) => ({
  ...bulb,
  color: BULB_COLORS[index % BULB_COLORS.length],
  delay: `${(index * 0.035).toFixed(3)}s`,
  blink: `${(2 + ((index * 7) % 10) / 6).toFixed(2)}s`,
}));

/**
 * Árvore de Natal ilustrada em SVG, com bolas de foto em HTML por cima.
 *
 * É o único componente de árvore do produto: a demonstração da landing, a
 * prévia do editor e o presente final usam exatamente esta renderização.
 * Não usa hooks, então funciona tanto como Server quanto Client Component.
 */
export function ChristmasTree({
  ornaments,
  lit,
  onOrnamentSelect,
  onStarSelect,
  starLabel = "Abrir a carta da estrela",
  idPrefix = "tree",
  className = "",
}: ChristmasTreeProps) {
  const slots = slotsFor(ornaments.length);
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div data-lit={lit} className={`relative aspect-[3/4] w-full select-none ${className}`}>
      {/* Halo de luz quente atrás da árvore quando acesa */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[-8%] rounded-full transition-opacity duration-[1600ms] ${lit ? "opacity-100" : "opacity-0"}`}
        style={{ background: "radial-gradient(closest-side, rgb(214 180 106 / 0.22), transparent 75%)" }}
      />

      <svg viewBox="0 0 300 400" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={id("tier")} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2f6b53" />
            <stop offset="55%" stopColor="#1d493b" />
            <stop offset="100%" stopColor="#102d27" />
          </linearGradient>
          <linearGradient id={id("tier-shade")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={id("trunk")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4a2f22" />
            <stop offset="50%" stopColor="#6b4532" />
            <stop offset="100%" stopColor="#3a241a" />
          </linearGradient>
          <radialGradient id={id("ball-berry")} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#e89a93" />
            <stop offset="60%" stopColor="#a94d4d" />
            <stop offset="100%" stopColor="#6e2c2f" />
          </radialGradient>
          <radialGradient id={id("ball-gold")} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fbeec6" />
            <stop offset="60%" stopColor="#d6b46a" />
            <stop offset="100%" stopColor="#8f6f32" />
          </radialGradient>
          <radialGradient id={id("bulb-glow")}>
            <stop offset="0%" stopColor="#ffe3a3" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#ffe3a3" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id("star")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff4d4" />
            <stop offset="55%" stopColor="#e2c482" />
            <stop offset="100%" stopColor="#b8954c" />
          </linearGradient>
        </defs>

        {/* Sombra no chão */}
        <ellipse cx="150" cy="368" rx="128" ry="10" fill="#000" opacity="0.35" />

        <g className="tree-body">
          <rect x="136" y="326" width="28" height="40" rx="4" fill={`url(#${id("trunk")})`} />
          {TREE_TIERS.map((tier) => {
            const d = tierPath(tier);
            return (
              <g key={tier.top}>
                <path d={d} fill={`url(#${id("tier")})`} />
                <path d={d} fill={`url(#${id("tier-shade")})`} />
                {/* Pontas de galhos que dão textura à copa */}
                <path
                  d={`M ${150 - tier.halfWidth * 0.55} ${tier.bottom - 18} q 18 -10 36 -4 M ${150 + tier.halfWidth * 0.2} ${tier.bottom - 26} q 20 -8 40 0 M ${150 - tier.halfWidth * 0.15} ${tier.bottom - 44} q 14 -8 28 -2`}
                  stroke="#4f8f72"
                  strokeOpacity="0.35"
                  strokeWidth="2"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            );
          })}
          {DECOR_BALLS.map((ball) => (
            <g key={`${ball.x}-${ball.y}`}>
              <line x1={ball.x} y1={ball.y - ball.r - 4} x2={ball.x} y2={ball.y - ball.r} stroke="#d6b46a" strokeWidth="1" opacity="0.7" />
              <circle cx={ball.x} cy={ball.y} r={ball.r} fill={`url(#${id(`ball-${ball.color}`)})`} />
            </g>
          ))}
        </g>

        {/* Fios e lâmpadas */}
        {GARLANDS.map((g) => (
          <path
            key={`${g.from.x}-${g.from.y}`}
            d={`M ${g.from.x} ${g.from.y} Q ${g.control.x} ${g.control.y} ${g.to.x} ${g.to.y}`}
            stroke="#0b1f1a"
            strokeOpacity="0.8"
            strokeWidth="1.2"
            fill="none"
          />
        ))}
        {BULBS.map((bulb) => (
          <g key={bulb.key} style={{ "--delay": bulb.delay, "--blink": bulb.blink } as CSSProperties}>
            <circle className="tree-bulb-glow" cx={bulb.x} cy={bulb.y + 2} r="9" fill={`url(#${id("bulb-glow")})`} />
            <ellipse className="tree-bulb" cx={bulb.x} cy={bulb.y + 2} rx="2.6" ry="3.4" fill={bulb.color} />
          </g>
        ))}

        {/* Estrela do topo */}
        <g className="tree-star">
          <circle
            cx={STAR_CENTER.x}
            cy={STAR_CENTER.y}
            r="34"
            fill={`url(#${id("bulb-glow")})`}
            className={`transition-opacity duration-1000 ${lit ? "opacity-80" : "opacity-20"}`}
          />
          <polygon
            points={starPoints(STAR_CENTER.x, STAR_CENTER.y, 22, 9)}
            fill={`url(#${id("star")})`}
            stroke="#fff6dc"
            strokeOpacity="0.7"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      {onStarSelect ? (
        <button
          type="button"
          onClick={onStarSelect}
          aria-label={starLabel}
          className="group absolute top-[7.5%] left-1/2 grid aspect-square w-[20%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
        >
          <span
            aria-hidden="true"
            className="animate-glow absolute inset-[8%] rounded-full border border-gold-300/50 shadow-[0_0_24px_rgba(236,217,167,0.45)] transition-transform group-hover:scale-110"
          />
        </button>
      ) : null}

      {ornaments.map((ornament, index) => {
        const slot = slots[index];
        if (!slot) return null;
        const position = toPercent(slot);
        const style: CSSProperties = {
          ...position,
          width: `${ORNAMENT_SIZE_PERCENT}%`,
          "--delay": `${(0.9 + index * 0.12).toFixed(2)}s`,
        } as CSSProperties;
        const content = (
          <OrnamentBall ornament={ornament} lit={lit} index={index} interactive={Boolean(onOrnamentSelect)} />
        );
        return onOrnamentSelect ? (
          <button
            key={ornament.id}
            type="button"
            onClick={() => onOrnamentSelect(index)}
            aria-label={`Abrir lembrança: ${ornament.label}`}
            className="group absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={style}
          >
            {content}
          </button>
        ) : (
          <div
            key={ornament.id}
            aria-hidden="true"
            className="absolute aspect-square -translate-x-1/2 -translate-y-1/2"
            style={style}
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}

function OrnamentBall({
  ornament,
  lit,
  index,
  interactive,
}: {
  ornament: TreeOrnament;
  lit: boolean;
  index: number;
  interactive: boolean;
}) {
  const sway: CSSProperties = {
    "--duration": `${(4.5 + (index % 4) * 0.6).toFixed(1)}s`,
    "--delay": `${(-(index * 0.7)).toFixed(1)}s`,
  } as CSSProperties;

  return (
    <span className="tree-reveal block size-full">
      <span className={`relative block size-full ${lit ? "animate-sway" : ""}`} style={sway}>
        {/* Gancho e tampa dourada da bola */}
        <span aria-hidden="true" className="absolute -top-[22%] left-1/2 h-[16%] w-px -translate-x-1/2 bg-gold-500/70" />
        <span
          aria-hidden="true"
          className="absolute -top-[9%] left-1/2 h-[13%] w-[26%] -translate-x-1/2 rounded-t-[3px] rounded-b-[1px] bg-gradient-to-b from-gold-300 to-gold-600 shadow-sm"
        />
        {interactive ? (
          <span
            aria-hidden="true"
            className="animate-glow absolute -inset-[14%] rounded-full bg-[radial-gradient(closest-side,rgba(236,217,167,0.38),transparent)]"
          />
        ) : null}
        <span
          className={`relative block size-full overflow-hidden rounded-full bg-gradient-to-br from-berry-400 to-berry-600 ring-[2.5px] ring-gold-400 shadow-[0_6px_14px_-4px_rgba(0,0,0,0.7)] transition-transform duration-300 ${
            interactive ? "group-hover:scale-110 group-focus-visible:scale-110 group-active:scale-95" : ""
          }`}
        >
          {ornament.imageUrl ? (
            // As bolas só aparecem depois da abertura: as fotos não disputam a rede com o código da página.
            <BlobImage src={ornament.imageUrl} alt="" fetchPriority="low" className="size-full object-cover" />
          ) : (
            ornament.art
          )}
          {/* Reflexo de vidro */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.55),rgba(255,255,255,0)_38%),radial-gradient(circle_at_70%_85%,rgba(0,0,0,0.35),transparent_55%)]"
          />
        </span>
      </span>
    </span>
  );
}
