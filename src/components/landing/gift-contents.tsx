import Link from "next/link";
import { GiftBoxArt } from "@/components/gift/gift-box-art";
import { Envelope } from "@/components/letter/envelope";
import { PlaceholderArt } from "@/components/tree/placeholder-art";
import { SectionHeading } from "./section-heading";

function OrnamentIllustration() {
  return (
    <div className="relative mx-auto mt-2 size-28">
      <span className="absolute -top-3 left-1/2 h-4 w-px -translate-x-1/2 bg-gold-500/70" aria-hidden="true" />
      <span className="absolute -top-1 left-1/2 h-3.5 w-8 -translate-x-1/2 rounded-t bg-gradient-to-b from-gold-300 to-gold-600" />
      <span className="relative block size-full overflow-hidden rounded-full ring-[3px] ring-gold-400 shadow-[0_0_40px_-6px_rgba(214,180,106,0.6)]">
        <PlaceholderArt variant="sunset" />
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.55),transparent_38%)]" />
      </span>
    </div>
  );
}

const ITEMS = [
  {
    title: "Bolas com fotografias",
    text: "Cada bola guarda uma lembrança especial.",
    art: <OrnamentIllustration />,
  },
  {
    title: "Presentes interativos",
    text: "Pequenos vales, bilhetes, promessas e pistas.",
    art: (
      <div className="flex items-end justify-center gap-2 pt-4">
        <GiftBoxArt type="vale" className="w-16" />
        <GiftBoxArt type="bilhete" className="w-20" />
        <GiftBoxArt type="pista" className="w-14" />
      </div>
    ),
  },
  {
    title: "Carta na estrela",
    text: "Uma mensagem especial que só aparece quando a pessoa acende a árvore.",
    art: (
      <div className="mx-auto w-40 pt-4">
        <Envelope open={false} sealText="♥" />
      </div>
    ),
  },
];

export function GiftContents() {
  return (
    <section
      id="o-presente"
      aria-labelledby="contents-title"
      className="relative scroll-mt-20 border-y border-cream/5 bg-pine-900/30 px-4 py-20 sm:px-6 lg:py-28"
    >
      <SectionHeading
        id="contents-title"
        eyebrow="O que vem no presente"
        title="Uma árvore que guarda a história de vocês"
        description="Quem recebe toca na estrela, vê a árvore se acender e descobre, uma a uma, as surpresas que você preparou."
      />
      <ul className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3">
        {ITEMS.map((item) => (
          <li key={item.title} className="card-surface flex flex-col rounded-3xl p-7 text-center">
            <div aria-hidden="true" className="flex h-36 items-center justify-center">
              {item.art}
            </div>
            <h3 className="mt-6 font-serif text-2xl font-semibold text-cream">{item.title}</h3>
            <p className="mt-2 text-sage">{item.text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-10 text-center text-sm text-sage">
        Prefere enviar flores?{" "}
        <Link
          href="/buque"
          className="inline-block py-1.5 font-semibold text-gold-400 underline-offset-4 hover:text-gold-300 hover:underline"
        >
          Monte um Buquê de Palavras
        </Link>
      </p>
    </section>
  );
}
