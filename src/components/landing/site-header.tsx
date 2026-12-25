import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { AccountLink } from "./account-link";

const NAV = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#o-presente", label: "O presente" },
  { href: "#planos", label: "Planos" },
  { href: "#duvidas", label: "Dúvidas" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-cream/5 bg-night/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 sm:px-6">
        {/* Em telas muito estreitas o nome quebra em duas linhas para caber ao lado das ações. */}
        <div className="flex min-w-0 [&_a>span]:whitespace-normal">
          <Logo />
        </div>
        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="rounded-full px-4 py-2 text-sm font-medium text-sage transition-colors hover:bg-cream/5 hover:text-cream"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <AccountLink />
          <ButtonLink href="/criar" size="sm" className="shrink-0">
            <span>
              Criar<span className="hidden min-[480px]:inline"> minha árvore</span>
            </span>
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}

export { NAV as SITE_NAV };
