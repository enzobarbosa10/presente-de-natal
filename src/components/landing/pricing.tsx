import { Check, Info } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PLANS } from "@/features/memories/constants";
import { SectionHeading } from "./section-heading";

export function Pricing() {
  return (
    <section id="planos" aria-labelledby="plans-title" className="scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading
        id="plans-title"
        eyebrow="Planos"
        title="Escolha o tamanho da sua árvore"
        description="Pagamento único, sem mensalidade."
      />
      <ul className="mx-auto mt-14 grid max-w-4xl gap-6 md:grid-cols-2">
        {PLANS.map((plan) => {
          const featured = plan.id === "completo";
          return (
            <li
              key={plan.id}
              className={`relative flex flex-col rounded-3xl p-7 sm:p-8 ${
                featured
                  ? "border border-gold-500/60 bg-[linear-gradient(180deg,rgba(214,180,106,0.14),rgba(16,45,39,0.85))] shadow-[0_30px_80px_-40px_rgba(214,180,106,0.5)]"
                  : "card-surface"
              }`}
            >
              {featured ? (
                <span className="absolute -top-3 left-7 rounded-full bg-gold-500 px-3 py-1 text-xs font-bold text-pine-900">
                  Mais completo
                </span>
              ) : null}
              <h3 className="font-serif text-3xl font-semibold text-cream">{plan.name}</h3>
              <p className="mt-4 flex items-baseline gap-2">
                <span className="font-serif text-5xl font-semibold text-cream">{plan.price}</span>
              </p>
              <p className="text-sm text-sage">Pagamento único</p>
              <ul className="mt-6 flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sage">
                    <Check className="mt-0.5 size-4 shrink-0 text-gold-400" strokeWidth={3} aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
              <ButtonLink href="/criar" variant={featured ? "primary" : "secondary"} className="mt-8 w-full">
                Criar minha árvore
              </ButtonLink>
            </li>
          );
        })}
      </ul>
      <p className="mx-auto mt-8 flex max-w-xl items-start justify-center gap-2 text-center text-xs leading-relaxed text-sage/80">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Valores de demonstração comercial. Nesta versão não há cobrança: criar uma árvore é gratuito e nenhuma compra é
        realizada.
      </p>
    </section>
  );
}
