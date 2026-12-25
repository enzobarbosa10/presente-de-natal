import { ChevronDown } from "lucide-react";
import { SectionHeading } from "./section-heading";

const QUESTIONS = [
  {
    q: "Como recebo e envio o presente?",
    a: "Ao finalizar a árvore, você recebe um link e um QR Code. Compartilhe pelo próprio celular, copie o link ou imprima o QR Code num cartão. O presente abre no navegador de qualquer aparelho com internet.",
  },
  {
    q: "Preciso criar uma conta?",
    a: "Para criar, sim: é na sua conta que ficam guardados os rascunhos e os presentes finalizados. Quem recebe não precisa de conta, basta abrir o link.",
  },
  {
    q: "Preciso instalar algum aplicativo?",
    a: "Não. Tudo funciona no navegador do celular ou do computador, tanto para criar quanto para abrir o presente.",
  },
  {
    q: "O presente expira?",
    a: "O link não tem data para expirar e continua valendo até você remover o presente em “Meus presentes”. Como esta é uma versão de demonstração, ainda não garantimos hospedagem permanente.",
  },
  {
    q: "Posso editar depois de criar?",
    a: "Sim. Entre na sua conta, abra “Meus presentes”, toque em “Editar”, ajuste o que quiser e depois em “Atualizar presente”: o mesmo link passa a mostrar a nova versão. O rascunho fica salvo na sua conta, então dá para continuar em outro aparelho.",
  },
  {
    q: "Quais formas de pagamento estarão disponíveis?",
    a: "A versão comercial deve aceitar Pix e cartão de crédito. Nesta demonstração não existe pagamento: os planos exibidos são apenas ilustrativos e nenhuma cobrança é feita.",
  },
  {
    q: "Existe garantia de 7 dias?",
    a: "Na versão comercial, compras on-line terão o direito de arrependimento de 7 dias previsto no Código de Defesa do Consumidor. Como esta demonstração não realiza vendas, não há valores a reembolsar.",
  },
];

export function Faq() {
  return (
    <section id="duvidas" aria-labelledby="faq-title" className="scroll-mt-20 border-t border-cream/5 px-4 py-20 sm:px-6 lg:py-28">
      <SectionHeading id="faq-title" eyebrow="Dúvidas" title="Perguntas frequentes" />
      <div className="mx-auto mt-12 max-w-3xl space-y-3">
        {QUESTIONS.map((item) => (
          <details key={item.q} className="group card-surface rounded-2xl open:border-gold-500/35">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-semibold text-cream [&::-webkit-details-marker]:hidden">
              {item.q}
              <ChevronDown
                className="size-5 shrink-0 text-gold-400 transition-transform duration-300 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="px-5 pb-5 leading-relaxed text-sage">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
