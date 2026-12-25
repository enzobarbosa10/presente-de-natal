import type { MetadataRoute } from "next";

// Mesma regra do `metadataBase` em layout.tsx.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const baseUrl = host ? `https://${host}` : "http://localhost:3000";

/**
 * Nada é bloqueado de propósito: as páginas pessoais (/presente, /buque/ID)
 * saem dos buscadores pelo `noindex` delas. Um Disallow impediria os robôs de
 * ler esse aviso e poderia quebrar a prévia do link nas redes sociais.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
