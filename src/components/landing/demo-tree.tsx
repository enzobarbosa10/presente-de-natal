import { Sparkles } from "lucide-react";
import { GiftBoxArt } from "@/components/gift/gift-box-art";
import { ChristmasTree, type TreeOrnament } from "@/components/tree/christmas-tree";
import { PLACEHOLDER_VARIANTS, PlaceholderArt } from "@/components/tree/placeholder-art";
import { Snow, StarryField } from "@/components/tree/sky";

const DEMO_ORNAMENTS: TreeOrnament[] = [
  "Pôr do sol na praia",
  "Noite de lua",
  "Trilha da serra",
  "Primeiro Natal",
  "Café de domingo",
  "Viagem à cidade",
  "Luzes da praça",
  "Nosso pedido",
].map((label, index) => ({
  id: `demo-${index}`,
  label,
  art: <PlaceholderArt variant={PLACEHOLDER_VARIANTS[index % PLACEHOLDER_VARIANTS.length]} />,
}));

/**
 * Demonstração da árvore na landing. Usa o mesmo componente ChristmasTree da
 * experiência real, com ilustrações originais no lugar das fotos.
 */
export function DemoTree() {
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <div className="night-sky relative overflow-hidden rounded-[2.25rem] border border-gold-500/20 px-5 pt-6 pb-5 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]">
        <StarryField count={26} />
        <Snow count={12} className="opacity-60" />

        <div className="relative text-center">
          <p className="text-[0.65rem] font-semibold tracking-[0.28em] text-gold-400 uppercase">Feliz Natal, Bia</p>
          <p className="font-serif text-2xl font-semibold text-cream">
            Rafa <span className="gold-text italic">&amp;</span> Bia
          </p>
          <p className="text-xs text-sage">Juntos há 3 anos, 2 meses e 9 dias</p>
        </div>

        <div className="relative mx-auto mt-2 w-[86%]">
          <ChristmasTree ornaments={DEMO_ORNAMENTS} lit idPrefix="demo-tree" />
        </div>

        <div data-lit="true" className="relative -mt-[5%] flex items-end justify-center gap-2">
          {(["vale", "promessa", "pista"] as const).map((type, index) => (
            <GiftBoxArt key={type} type={type} className={index === 1 ? "w-16" : "w-13"} />
          ))}
        </div>
      </div>

      {/* Cartões flutuantes: mostram o que acontece ao tocar */}
      <div className="animate-float card-surface absolute top-[30%] -left-2 hidden w-44 rounded-2xl p-3 sm:block md:-left-10">
        <p className="text-[0.65rem] font-semibold tracking-[0.2em] text-gold-400 uppercase">Lembrança 4</p>
        <p className="font-serif text-lg leading-tight text-cream">Nosso primeiro Natal</p>
        <p className="mt-1 text-xs text-sage italic">“Você queimou o peru e eu me apaixonei de novo.”</p>
      </div>
      <div className="animate-float card-surface absolute top-[8%] -right-2 hidden items-center gap-2 rounded-full px-3 py-2 [animation-delay:-2.5s] sm:flex md:-right-8">
        <Sparkles className="size-4 text-gold-400" aria-hidden="true" />
        <span className="text-xs font-semibold text-cream">Toque na estrela</span>
      </div>

      <figcaption className="sr-only">
        Demonstração: uma árvore de Natal com oito bolas contendo lembranças ilustradas, uma estrela no topo e três
        presentes embaixo.
      </figcaption>
    </figure>
  );
}
