import { UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { Logo } from "@/components/ui/logo";

/** Topo das páginas da conta: logotipo e menu da pessoa logada. */
export function AccountHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-cream/5 bg-night/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Logo />
        <Suspense fallback={<span className="size-7" />}>
          <UserButton />
        </Suspense>
      </div>
    </header>
  );
}
