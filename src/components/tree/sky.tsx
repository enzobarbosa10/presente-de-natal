import type { CSSProperties } from "react";

/**
 * Céu estrelado e neve. As posições são derivadas do índice (sem Math.random)
 * para que o HTML seja idêntico no servidor e no navegador. Todas as
 * animações usam apenas transform/opacity e somem com prefers-reduced-motion.
 */

export function StarryField({ count = 40, className = "" }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {Array.from({ length: count }, (_, i) => {
        const size = 1 + ((i * 7) % 3) * 0.6;
        const style = {
          left: `${(i * 37 + 11) % 100}%`,
          top: `${(i * 53 + 7) % 70}%`,
          width: `${size}px`,
          height: `${size}px`,
          "--duration": `${2.4 + ((i * 13) % 30) / 10}s`,
          "--delay": `${-((i * 17) % 40) / 10}s`,
        } as CSSProperties;
        return <span key={i} className="animate-twinkle absolute rounded-full bg-cream" style={style} />;
      })}
    </div>
  );
}

export function Snow({ count = 24, className = "" }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {Array.from({ length: count }, (_, i) => {
        const size = 3 + ((i * 13) % 5);
        const style = {
          left: `${(i * 61 + 3) % 100}%`,
          width: `${size}px`,
          height: `${size}px`,
          opacity: 0.35 + ((i * 11) % 5) / 10,
          "--duration": `${11 + ((i * 7) % 10)}s`,
          // Atraso negativo: a neve já começa espalhada pela tela.
          "--delay": `${-((i * 37) % 140) / 10}s`,
          "--drift": `${((i % 5) - 2) * 14}px`,
        } as CSSProperties;
        return <span key={i} className="snowflake" style={style} />;
      })}
    </div>
  );
}
