interface EnvelopeProps {
  open: boolean;
  sealText: string;
  className?: string;
}

/**
 * Envelope ilustrado. Com `open`, a aba gira para trás e a carta sobe.
 * Camadas (de trás para frente): fundo → aba aberta → carta → bolso → aba fechada.
 */
export function Envelope({ open, sealText, className = "" }: EnvelopeProps) {
  return (
    <div data-open={open} className={`relative mx-auto aspect-[4/3] w-full [perspective:900px] ${className}`}>
      {/* Fundo */}
      <div className="absolute inset-0 rounded-xl bg-[#d9c39b] shadow-[0_30px_60px_-25px_rgba(0,0,0,0.85)]" />

      {/* Carta */}
      <div className="envelope-letter absolute inset-x-[7%] top-[6%] bottom-[6%] z-10 rounded-md paper-texture px-[8%] pt-[8%]">
        <div className="h-1.5 w-1/3 rounded bg-berry-500/40" />
        <div className="mt-[8%] space-y-[6%]">
          {[92, 80, 88, 60].map((width) => (
            <div key={width} className="h-1 rounded bg-ink/15" style={{ width: `${width}%` }} />
          ))}
        </div>
      </div>

      {/* Bolso frontal */}
      <svg viewBox="0 0 400 300" className="absolute inset-0 z-20 size-full" aria-hidden="true">
        <path d="M0 300 L0 70 L200 190 L400 70 L400 300 Z" fill="#e8d6b2" />
        <path d="M0 300 L200 160 L400 300 Z" fill="#efdfbf" />
        <path d="M0 300 L200 160 L400 300" fill="none" stroke="#c9ae80" strokeWidth="1.5" opacity="0.6" />
      </svg>

      {/* Aba superior com selo de cera */}
      <div className="envelope-flap absolute inset-x-0 top-0 h-[62%]">
        <svg viewBox="0 0 400 186" className="size-full" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 H400 L200 186 Z" fill="#e2cca3" stroke="#c9ae80" strokeWidth="1.5" />
        </svg>
        <span
          className={`absolute top-[82%] left-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#c96b66,#8a3b3d_70%)] font-serif text-lg font-bold text-cream shadow-[0_4px_10px_rgba(0,0,0,0.45)] ring-4 ring-berry-600/40 transition-opacity duration-300 ${
            open ? "opacity-0" : "opacity-100"
          }`}
          aria-hidden="true"
        >
          {sealText}
        </span>
      </div>
    </div>
  );
}
