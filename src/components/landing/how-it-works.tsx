import { Camera, PenLine, Send } from "lucide-react";
import { SectionHeading } from "./section-heading";

const STEPS = [
  {
    icon: Camera,
    title: "Pendure suas fotos.",
    text: "Escolha as lembranças mais especiais de vocês.",
  },
  {
    icon: PenLine,
    title: "Escreva seus bilhetes.",
    text: "Adicione mensagens, presentes simbólicos e uma carta especial.",
  },
  {
    icon: Send,
    title: "Envie o link.",
    text: "Compartilhe seu presente e surpreenda quem você ama.",
  },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" aria-labelledby="how-title" className="scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading id="how-title" eyebrow="Como funciona" title="Três passos até a surpresa" />
      <ol className="mx-auto mt-14 grid max-w-5xl gap-5 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="card-surface relative rounded-3xl p-7">
            <span
              aria-hidden="true"
              className="absolute top-5 right-6 font-serif text-6xl leading-none font-semibold text-gold-500/15"
            >
              {index + 1}
            </span>
            <span className="grid size-12 place-items-center rounded-2xl bg-pine-700 text-gold-400">
              <step.icon className="size-5" aria-hidden="true" />
            </span>
            <h3 className="mt-5 font-serif text-2xl font-semibold text-cream">
              <span className="sr-only">Passo {index + 1}: </span>
              {step.title}
            </h3>
            <p className="mt-2 text-sage">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
