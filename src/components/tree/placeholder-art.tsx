/**
 * Mini-cenas ilustradas (SVG original) usadas no lugar de fotos na
 * demonstração da landing e quando uma imagem não está disponível.
 */
export type PlaceholderVariant = "sunset" | "moon" | "mountain" | "lights" | "coffee" | "city";

export const PLACEHOLDER_VARIANTS: readonly PlaceholderVariant[] = [
  "sunset",
  "moon",
  "mountain",
  "lights",
  "coffee",
  "city",
];

export function PlaceholderArt({ variant }: { variant: PlaceholderVariant }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {variant === "sunset" && (
        <>
          <rect width="100" height="100" fill="#f2b07a" />
          <rect width="100" height="55" fill="#e98a6b" />
          <rect width="100" height="30" fill="#c8607a" />
          <circle cx="50" cy="60" r="16" fill="#ffd98f" />
          <rect y="62" width="100" height="38" fill="#2f5868" />
          <path d="M0 70 h100 M10 78 h40 M55 84 h35" stroke="#ffd98f" strokeOpacity=".45" strokeWidth="2" />
          <circle cx="42" cy="56" r="3" fill="#1b2a33" />
          <rect x="39.5" y="58" width="5" height="9" rx="2" fill="#1b2a33" />
          <circle cx="52" cy="55" r="3" fill="#1b2a33" />
          <rect x="49.5" y="57" width="5" height="10" rx="2" fill="#1b2a33" />
        </>
      )}
      {variant === "moon" && (
        <>
          <rect width="100" height="100" fill="#13294a" />
          <circle cx="62" cy="38" r="16" fill="#f6e7bf" />
          <circle cx="70" cy="33" r="14" fill="#13294a" />
          {[
            [20, 20],
            [30, 50],
            [80, 70],
            [15, 75],
            [45, 25],
            [88, 18],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#fff6dc" />
          ))}
          <path d="M0 82 Q 25 70 50 82 T 100 80 V100 H0Z" fill="#0b1b33" />
        </>
      )}
      {variant === "mountain" && (
        <>
          <rect width="100" height="100" fill="#a9d3cf" />
          <path d="M-5 80 L30 35 L52 62 L70 40 L105 80 Z" fill="#3b7a60" />
          <path d="M30 35 L38 45 L32 44 L27 48 L24 43 Z M70 40 L77 49 L72 48 L66 51 L64 47Z" fill="#f7f1e6" />
          <path d="M-5 100 L-5 78 Q 30 66 60 80 T 105 76 V100 Z" fill="#1d493b" />
          <circle cx="80" cy="20" r="8" fill="#fff1d0" />
        </>
      )}
      {variant === "lights" && (
        <>
          <rect width="100" height="100" fill="#1a1414" />
          {[
            [20, 25, 10, "#f5b85b"],
            [70, 20, 14, "#ef8a7f"],
            [40, 70, 12, "#ffd88a"],
            [82, 72, 9, "#f5b85b"],
            [15, 80, 7, "#ef8a7f"],
          ].map(([x, y, r, c]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c as string} opacity=".55" />
          ))}
          <path
            d="M50 72 C 30 58 30 40 42 38 C 47 37 50 41 50 44 C 50 41 53 37 58 38 C 70 40 70 58 50 72 Z"
            fill="#a94d4d"
            stroke="#ffd88a"
            strokeWidth="1.5"
          />
        </>
      )}
      {variant === "coffee" && (
        <>
          <rect width="100" height="100" fill="#efe3cc" />
          <rect x="0" y="70" width="100" height="30" fill="#c9a87a" />
          <rect x="22" y="46" width="24" height="26" rx="4" fill="#a94d4d" />
          <path d="M46 52 q 9 0 9 8 t -9 8" stroke="#a94d4d" strokeWidth="3.5" fill="none" />
          <rect x="56" y="48" width="22" height="24" rx="4" fill="#1d493b" />
          <path d="M78 54 q 8 0 8 7 t -8 7" stroke="#1d493b" strokeWidth="3.5" fill="none" />
          <path d="M30 40 q 4 -6 0 -12 M38 40 q 4 -6 0 -12 M64 42 q 4 -6 0 -12" stroke="#b9a58a" strokeWidth="2" fill="none" />
        </>
      )}
      {variant === "city" && (
        <>
          <rect width="100" height="100" fill="#3a2f5b" />
          <rect width="100" height="45" fill="#d98a7a" opacity=".55" />
          <path d="M0 100 V60 h14 V45 h12 V62 h10 V38 h16 V58 h12 V50 h14 V66 h22 V100 Z" fill="#1b1830" />
          {[
            [4, 66],
            [18, 50],
            [20, 58],
            [40, 44],
            [46, 52],
            [40, 62],
            [66, 56],
            [70, 64],
            [86, 72],
          ].map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" fill="#ffd88a" />
          ))}
        </>
      )}
    </svg>
  );
}
