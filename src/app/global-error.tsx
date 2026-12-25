"use client";

import type { CSSProperties } from "react";

const action: CSSProperties = {
  minHeight: 48,
  padding: "0 24px",
  borderRadius: 999,
  border: "1px solid #d6b46a",
  font: "600 15px/46px system-ui, sans-serif",
  cursor: "pointer",
};

/**
 * Falha no próprio layout raiz. Substitui o documento inteiro, então não usa
 * nada dele: nem globals.css, nem fontes, nem Clerk, nem componentes do site.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR" style={{ colorScheme: "dark", background: "#091714" }}>
      <body style={{ margin: 0, color: "#f7f1e6", fontFamily: "system-ui, sans-serif" }}>
        <title>Algo não saiu como esperado · Árvore de Memórias</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <main
          style={{
            boxSizing: "border-box",
            minHeight: "100dvh",
            maxWidth: 448,
            margin: "0 auto",
            padding: 24,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: 0, font: "600 30px/1.25 Georgia, serif" }}>Algo não saiu como esperado</h1>
          <p style={{ margin: 0, color: "#b9c5ba", lineHeight: 1.6 }}>
            O site teve um problema ao abrir. Espere um instante e tente de novo.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12, marginTop: 8 }}>
            <button type="button" onClick={() => retry()} style={{ ...action, background: "#d6b46a", color: "#091714" }}>
              Tentar de novo
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- recarrega o site do zero, sem depender do roteador */}
            <a href="/" style={{ ...action, color: "#f7f1e6", textDecoration: "none" }}>
              Ir para o início
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
