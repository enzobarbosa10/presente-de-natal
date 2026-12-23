import { Heart } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { StarryField } from "@/components/tree/sky";
import { DemoTree } from "./demo-tree";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <StarryField count={40} className="opacity-70" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pt-20 lg:pb-28">
        <div className="animate-fade-up text-center lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-pine-900/50 px-4 py-1.5 text-xs font-semibold tracking-wide text-gold-300">
            <Heart className="size-3.5 fill-berry-500 text-berry-500" aria-hidden="true" />
            Presente digital de Natal para casais
          </p>
          <h1
            id="hero-title"
            className="mt-6 font-serif text-[2.55rem] leading-[1.04] font-semibold text-balance text-cream sm:text-6xl lg:text-[4.1rem]"
          >
            Neste Natal, presenteie com as lembranças que fazem{" "}
            <span className="gold-text italic">vocês serem vocês.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-sage lg:mx-0">
            Transforme suas fotos, histórias e promessas em uma árvore de Natal interativa, feita especialmente para
            quem você ama.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <ButtonLink href="/criar" size="lg">
              Criar minha árvore
            </ButtonLink>
            <ButtonLink href="#o-presente" size="lg" variant="secondary">
              Conhecer o presente
            </ButtonLink>
          </div>
          <p className="mt-5 text-xs text-sage/80">Pronto em poucos minutos · Funciona no celular · Sem aplicativo</p>
        </div>

        <div className="animate-fade-up [animation-delay:150ms]">
          <DemoTree />
        </div>
      </div>
    </section>
  );
}
