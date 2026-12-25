"use client";

import { useAuth } from "@clerk/nextjs";
import { Gift, UserRound } from "lucide-react";
import Link from "next/link";

/**
 * "Entrar" para visitantes; "Meus presentes" para quem já está logado. Em telas
 * estreitas fica só o ícone, e o texto continua como nome acessível.
 */
export function AccountLink() {
  const { isLoaded, isSignedIn } = useAuth();
  // Reserva o espaço enquanto o Clerk carrega, para o cabeçalho não pular.
  if (!isLoaded) return <span className="size-11 shrink-0 sm:w-28" aria-hidden="true" />;
  const Icon = isSignedIn ? Gift : UserRound;
  return (
    <Link
      href={isSignedIn ? "/meus-presentes" : "/entrar"}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-medium text-sage transition-colors hover:bg-cream/5 hover:text-cream sm:w-auto sm:px-4"
    >
      <Icon className="size-5 sm:hidden" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{isSignedIn ? "Meus presentes" : "Entrar"}</span>
    </Link>
  );
}
