import type { ReactNode } from "react";
import { StarryField } from "@/components/tree/sky";
import { Logo } from "./logo";

interface StatusScreenProps {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
}

/** Tela cheia para estados de carregamento, vazio e erro, na identidade do produto. */
export function StatusScreen({ title, children, actions, icon }: StatusScreenProps) {
  return (
    <main className="night-sky relative flex min-h-dvh flex-col">
      <StarryField count={24} />
      <header className="relative px-5 py-4">
        <Logo />
      </header>
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 pb-16 text-center">
        {icon ? <div className="text-gold-400">{icon}</div> : null}
        <h1 className="font-serif text-3xl leading-tight font-semibold text-balance">{title}</h1>
        {children ? <div className="space-y-3 text-sm leading-relaxed text-sage">{children}</div> : null}
        {actions ? <div className="mt-2 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center">{actions}</div> : null}
      </div>
    </main>
  );
}

export function LoadingScreen({ label = "Preparando seu presente…" }: { label?: string }) {
  return (
    <main className="night-sky relative grid min-h-dvh place-items-center" aria-busy="true">
      <StarryField count={24} />
      <div className="relative flex flex-col items-center gap-4" role="status">
        <span className="animate-glow block size-12 rounded-full bg-[radial-gradient(closest-side,rgba(236,217,167,0.8),transparent)]" />
        <p className="text-sm text-sage">{label}</p>
      </div>
    </main>
  );
}
