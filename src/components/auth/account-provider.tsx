import { ptBR } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import type { ReactNode } from "react";

/**
 * Login (Clerk) em português e com as cores do site. Envolve só as páginas que
 * usam a conta: quem abre um presente não precisa baixar os scripts de login.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      localization={ptBR}
      signInUrl="/entrar"
      signUpUrl="/cadastro"
      appearance={{
        variables: {
          colorPrimary: "#d6b46a",
          colorPrimaryForeground: "#091714",
          colorBackground: "#0c1f1b",
          colorForeground: "#f7f1e6",
          colorMutedForeground: "#b9c5ba",
          colorInput: "#102d27",
          colorInputForeground: "#f7f1e6",
          colorNeutral: "#f7f1e6",
          fontFamily: "var(--font-manrope)",
          borderRadius: "0.75rem",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}
