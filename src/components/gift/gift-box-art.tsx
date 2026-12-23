import type { GiftType } from "@/features/memories/types";

const PALETTES: Record<GiftType, { body: string; shade: string; ribbon: string }> = {
  vale: { body: "#a94d4d", shade: "#7d3638", ribbon: "#e2c482" },
  bilhete: { body: "#efe3cc", shade: "#d3c19f", ribbon: "#a94d4d" },
  promessa: { body: "#2a5f4c", shade: "#1d493b", ribbon: "#e2c482" },
  pista: { body: "#d6b46a", shade: "#b08c44", ribbon: "#163b32" },
};

/** Caixa de presente ilustrada; a tampa (`.gift-lid`) sobe quando o pai tem data-opening="true". */
export function GiftBoxArt({ type, className = "" }: { type: GiftType; className?: string }) {
  const { body, shade, ribbon } = PALETTES[type];
  return (
    <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`} aria-hidden="true">
      <ellipse cx="50" cy="94" rx="40" ry="5" fill="#000" opacity="0.35" />
      <rect x="14" y="44" width="72" height="48" rx="3" fill={body} />
      <rect x="14" y="44" width="72" height="8" fill={shade} opacity="0.7" />
      <rect x="44" y="44" width="12" height="48" fill={ribbon} />
      <g className="gift-lid">
        <rect x="8" y="31" width="84" height="15" rx="3" fill={body} />
        <rect x="8" y="41" width="84" height="5" fill={shade} opacity="0.6" />
        <rect x="44" y="31" width="12" height="15" fill={ribbon} />
        <path d="M50 31 C 36 14 22 22 30 30 C 34 33 44 32 50 31 Z" fill={ribbon} />
        <path d="M50 31 C 64 14 78 22 70 30 C 66 33 56 32 50 31 Z" fill={ribbon} />
        <circle cx="50" cy="31" r="4.5" fill={ribbon} stroke={shade} strokeWidth="1" />
      </g>
    </svg>
  );
}
