import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_URL } from "@/lib/seo";

/** Os únicos endereços do site público. Qualquer outro host (o sslip do Coolify, por exemplo) bloqueia tudo. */
const HOSTS_PUBLICOS = ["smartdayz.com", "www.smartdayz.com"];

/** Telas de conta, do app e a API: fora do rastreamento. As páginas públicas ficam liberadas. */
const BLOQUEADAS = [
  "/api/",
  "/app",
  "/br/app",
  "/login",
  "/br/login",
  "/forgot-password",
  "/reset-password",
  "/br/esqueci-a-senha",
  "/br/nova-senha",
  "/dashboard",
  "/paywall",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = ((await headers()).get("host") ?? "").split(":")[0].toLowerCase();
  if (!HOSTS_PUBLICOS.includes(host)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: BLOQUEADAS },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
