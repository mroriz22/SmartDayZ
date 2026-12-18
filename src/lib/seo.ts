import type { Metadata } from "next";
import { LOCALE_OG, ROTAS, type Lingua, type Rota } from "@/lib/lingua";

/** Domínio de produção: canonical, hreflang, og:url e sitemap sempre apontam para cá. */
export const SITE_URL = "https://smartdayz.com";

/** Imagem de compartilhar gerada pelo app (src/app/opengraph-image.tsx e src/app/br/opengraph-image.tsx), 1200x630. */
const IMAGEM_OG: Record<Lingua, string> = {
  en: `${SITE_URL}/opengraph-image`,
  pt: `${SITE_URL}/br/opengraph-image`,
};

/** Endereço absoluto de uma rota (a raiz sai sem barra final, como no sitemap). */
export function urlAbsoluta(caminho: string): string {
  return `${SITE_URL}${caminho === "/" ? "" : caminho}`;
}

/**
 * Página pública: título e descrição próprios, canonical para ela mesma, hreflang para a outra
 * língua e x-default (o inglês), e os cartões de compartilhamento com a imagem 1200x630.
 */
export function metaPublica(
  lingua: Lingua,
  rota: Rota,
  { title, description }: { title: string; description: string },
): Metadata {
  const outra: Lingua = lingua === "en" ? "pt" : "en";
  const url = urlAbsoluta(ROTAS[lingua][rota]);
  const imagem = { url: IMAGEM_OG[lingua], width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        en: urlAbsoluta(ROTAS.en[rota]),
        "pt-BR": urlAbsoluta(ROTAS.pt[rota]),
        "x-default": urlAbsoluta(ROTAS.en[rota]),
      },
    },
    openGraph: {
      type: "website",
      siteName: "SmartDayZ",
      locale: LOCALE_OG[lingua],
      alternateLocale: [LOCALE_OG[outra]],
      url,
      title,
      description,
      images: [imagem],
    },
    twitter: { card: "summary_large_image", title, description, images: [IMAGEM_OG[lingua]] },
  };
}

/** Tela de conta ou do app: fora do buscador, sem seguir os links. */
export function metaPrivada(title: string): Metadata {
  return { title, robots: { index: false, follow: false } };
}
