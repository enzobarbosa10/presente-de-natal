import Link from "next/link";
import { StarShape } from "./star-shape";

/** Logotipo tipográfico: estrela + nome em serifada. */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group -my-2.5 inline-flex min-h-11 items-center gap-2 rounded-lg" aria-label="Árvore de Memórias, página inicial">
      <StarShape
        className="size-6 shrink-0 transition-transform duration-500 group-hover:rotate-[36deg]"
        gradientId="logo-star"
      />
      <span className="font-serif text-[1.35rem] leading-none font-semibold tracking-tight whitespace-nowrap text-cream">
        Árvore <span className="text-gold-400 italic">de</span> Memórias
      </span>
    </Link>
  );
}
