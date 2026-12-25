import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança de todas as respostas. Sem CSP de scripts: as páginas
 * pré-renderizadas (PPR) não têm nonce e o Clerk carrega scripts próprios.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // O link do presente é o que dá acesso a ele: outros sites só recebem o domínio.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  // Só o que o site não usa. Copiar e compartilhar ficam no padrão do navegador.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
