"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";

/** "Entrar" para visitantes; "Meus presentes" para quem já está logado. */
export function AccountLink() {
  const { isLoaded, isSignedIn } = useAuth();
  // Reserva o espaço enquanto o Clerk carrega, para o cabeçalho não pular.
  if (!isLoaded) return <span className="hidden w-28 sm:block" aria-hidden="true" />;
  return (
    <Link
      href={isSignedIn ? "/meus-presentes" : "/entrar"}
      className="hidden rounded-full px-4 py-2 text-sm font-medium text-sage transition-colors hover:bg-cream/5 hover:text-cream sm:inline-flex"
    >
      {isSignedIn ? "Meus presentes" : "Entrar"}
    </Link>
  );
}
