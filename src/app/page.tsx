import { AccountProvider } from "@/components/auth/account-provider";
import { Faq } from "@/components/landing/faq";
import { GiftContents } from "@/components/landing/gift-contents";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Pricing } from "@/components/landing/pricing";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { ButtonLink } from "@/components/ui/button";
import { StarShape } from "@/components/ui/star-shape";

export default function LandingPage() {
  return (
    <AccountProvider>
      <SiteHeader />
      <main className="night-sky">
        <Hero />
        <HowItWorks />
        <GiftContents />
        <Pricing />
        <Faq />
        <section aria-labelledby="final-cta" className="px-4 pb-24 sm:px-6">
          <div className="card-surface mx-auto flex max-w-3xl flex-col items-center gap-5 rounded-[2rem] px-6 py-14 text-center">
            <StarShape className="animate-float size-12" gradientId="cta-star" />
            <h2 id="final-cta" className="font-serif text-4xl leading-tight font-semibold text-balance sm:text-5xl">
              A melhor parte do Natal é o que vocês já viveram.
            </h2>
            <p className="max-w-md text-sage">Monte a árvore em poucos minutos e veja a prévia antes de finalizar.</p>
            <ButtonLink href="/criar" size="lg">
              Criar minha árvore
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </AccountProvider>
  );
}
