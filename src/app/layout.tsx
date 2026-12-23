import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";

// Serifada elegante para títulos e mensagens românticas.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

// Sans-serif moderna para interface, formulários e botões.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
  fallback: ["Segoe UI", "system-ui", "Roboto", "sans-serif"],
});

export const metadata: Metadata = {
  title: {
    default: "Árvore de Memórias — um presente de Natal feito de lembranças",
    template: "%s · Árvore de Memórias",
  },
  description:
    "Transforme fotos, histórias e promessas em uma árvore de Natal interativa, feita especialmente para quem você ama.",
  applicationName: "Árvore de Memórias",
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000",
  ),
};

export const viewport: Viewport = {
  themeColor: "#091714",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${cormorant.variable} ${manrope.variable} antialiased`}>
      <body className="min-h-dvh">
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
      </body>
    </html>
  );
}
