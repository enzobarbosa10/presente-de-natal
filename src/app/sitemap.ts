import type { MetadataRoute } from "next";

// Mesma regra do `metadataBase` em layout.tsx.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const baseUrl = host ? `https://${host}` : "http://localhost:3000";

/** Só as páginas públicas: presentes, editor e conta usam `noindex`. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${baseUrl}/` }, { url: `${baseUrl}/buque` }];
}
