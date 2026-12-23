import type { Viewport } from "next";
import { Geist_Mono } from "next/font/google";

/**
 * Identidade própria do Buquê de Palavras: fundo preto e tipografia
 * monoespaçada, sem herdar a paleta natalina da Árvore de Memórias.
 * O canvas lê esta mesma família (via CSS herdado) para desenhar as letras.
 */
const bouquetMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function BouquetLayout({ children }: LayoutProps<"/buque">) {
  return <div className={`${bouquetMono.className} min-h-dvh bg-black text-white`}>{children}</div>;
}
