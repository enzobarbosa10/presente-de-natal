import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { SITE_NAV } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="border-t border-cream/5 bg-night px-4 pt-14 pb-10 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="font-serif text-lg text-sage italic">Lembranças que se acendem no Natal.</p>
        </div>
        <nav aria-label="Rodapé">
          <ul className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
            {SITE_NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="inline-block py-1.5 text-sage hover:text-cream">
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <Link href="/criar" className="inline-block py-1.5 font-semibold text-gold-400 hover:text-gold-300">
                Criar minha árvore
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto mt-12 max-w-6xl border-t border-cream/5 pt-6 text-xs leading-relaxed text-sage/80">
        Árvore de Memórias é um produto demonstrativo (MVP): não há pagamentos nem garantia de hospedagem
        permanente. Criar exige uma conta, e os presentes ficam salvos no servidor. Quem recebe só precisa do link.
      </p>
    </footer>
  );
}
