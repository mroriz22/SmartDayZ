import type { MetadataRoute } from "next";
import { ROTAS, type Rota } from "@/lib/lingua";
import { urlAbsoluta } from "@/lib/seo";

/** Cada página nas duas versões: a de fora (inglês) e a do Brasil (/br, português). Login e telas do app ficam de fora. */
const PAGINAS_PUBLICAS: { rota: Rota; priority: number }[] = [
  { rota: "home", priority: 1 },
  { rota: "precos", priority: 0.8 },
  { rota: "quiz", priority: 0.7 },
  { rota: "estudos", priority: 0.5 },
  { rota: "termos", priority: 0.3 },
  { rota: "privacidade", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  // Só em português, por isso sem a outra língua.
  const soEmPortugues: MetadataRoute.Sitemap = [
    { url: urlAbsoluta("/br/matriz-de-eisenhower"), changeFrequency: "monthly", priority: 0.7 },
  ];
  const nasDuasLinguas = PAGINAS_PUBLICAS.flatMap(({ rota, priority }) => {
    const alternates = {
      languages: {
        en: urlAbsoluta(ROTAS.en[rota]),
        "pt-BR": urlAbsoluta(ROTAS.pt[rota]),
        "x-default": urlAbsoluta(ROTAS.en[rota]),
      },
    };
    return (["en", "pt"] as const).map((lingua) => ({
      url: urlAbsoluta(ROTAS[lingua][rota]),
      changeFrequency: "monthly" as const,
      priority,
      alternates,
    }));
  });
  return [...nasDuasLinguas, ...soEmPortugues];
}
