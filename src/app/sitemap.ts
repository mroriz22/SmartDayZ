import type { MetadataRoute } from "next";
import { ROTAS, type Rota } from "@/lib/lingua";

/** Domínio de produção fixo: o sitemap nunca pode sair com localhost. */
const SITE_URL = "https://smartdayz.com";

/** Cada página nas duas versões: a de fora (inglês) e a do Brasil (/br, português). */
const PAGINAS_PUBLICAS: { rota: Rota; priority: number }[] = [
  { rota: "home", priority: 1 },
  { rota: "precos", priority: 0.8 },
  { rota: "quiz", priority: 0.7 },
  { rota: "termos", priority: 0.3 },
  { rota: "privacidade", priority: 0.3 },
];

const url = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGINAS_PUBLICAS.flatMap(({ rota, priority }) =>
    (["en", "pt"] as const).map((lingua) => ({
      url: url(ROTAS[lingua][rota]),
      changeFrequency: "monthly" as const,
      priority,
      alternates: { languages: { "en-US": url(ROTAS.en[rota]), "pt-BR": url(ROTAS.pt[rota]) } },
    })),
  );
}
