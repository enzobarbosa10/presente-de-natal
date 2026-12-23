import type { ReactNode } from "react";
import { StarryField } from "@/components/tree/sky";
import { Logo } from "@/components/ui/logo";

/** Moldura das telas de login e cadastro, na identidade do produto. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="night-sky relative flex min-h-dvh flex-col">
      <StarryField count={24} />
      <header className="relative px-5 py-4">
        <Logo />
      </header>
      <div className="relative flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0">
        {children}
      </div>
    </main>
  );
}
