import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { BotaoLink } from "@/components/product/landing/lp-ui";
import { SiteFooter, SiteNav } from "@/components/product/landing/site";
import { SITE_URL } from "@/lib/seo";
import { Matriz } from "./matriz";
import "./pagina.css";

/** Página para quem procura no Google (texto aprovado pela Wanessa em 29/12/2026). Pública e no sitemap; tem link no rodapé da página inicial. */

const TITULO = "Matriz de Eisenhower online grátis para preencher";
const DESCRICAO =
  "Preencha a matriz de Eisenhower aqui mesmo, sem cadastro, e imprima ou salve em PDF. Com exemplo em cada quadrante e como decidir onde a tarefa entra.";
const URL = `${SITE_URL}/br/matriz-de-eisenhower`;
const IMAGEM = `${SITE_URL}/br/opengraph-image`;

// Só existe em português: por isso não usa metaPublica, que declara a outra língua no hreflang.
export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: URL },
  openGraph: {
    type: "article",
    siteName: "SmartDayZ",
    locale: "pt_BR",
    url: URL,
    title: TITULO,
    description: DESCRICAO,
    images: [{ url: IMAGEM, width: 1200, height: 630, alt: TITULO }],
  },
  twitter: { card: "summary_large_image", title: TITULO, description: DESCRICAO, images: [IMAGEM] },
};

const DADOS = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      headline: "Matriz de Eisenhower online, para preencher agora",
      description:
        "Preencha a matriz de Eisenhower aqui mesmo, sem cadastro, e imprima ou salve em PDF. Com exemplo em cada quadrante e como decidir onde a tarefa entra.",
      inLanguage: "pt-BR",
      datePublished: "2026-12-29",
      dateModified: "2026-12-29",
      mainEntityOfPage: "https://smartdayz.com/br/matriz-de-eisenhower",
      author: {
        "@type": "Person",
        name: "Wanessa Ribeiro",
        url: "https://www.instagram.com/wanessa.ribeiroo/",
      },
      publisher: { "@type": "Organization", name: "SmartDayZ", url: "https://smartdayz.com" },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "SmartDayZ", item: "https://smartdayz.com" },
        {
          "@type": "ListItem",
          position: 2,
          name: "Matriz de Eisenhower online, para preencher agora",
          item: "https://smartdayz.com/br/matriz-de-eisenhower",
        },
      ],
    },
  ],
};

export default function MatrizDeEisenhowerBr() {
  return (
    <div className="font-display flex flex-1 flex-col bg-canvas text-navy">
      <JsonLd dados={DADOS} />
      <SiteNav base="/br" lingua="pt" />
      <main className="pg">
        <header className="pg-topo">
          <div className="pg-casca">
            <h1>Matriz de Eisenhower online, para preencher agora</h1>
            <p className="pg-lead">
              Escreva suas tarefas nos quatro espaços. Não precisa de conta, e o que você digitar
              fica só no seu navegador.
            </p>
          </div>
        </header>
        <div className="pg-casca">
          <Matriz />
          <section className="pg-bloco">
            <h2>Como preencher</h2>
            <div className="pg-corpo">
              <p>
                Pergunte primeiro se a tarefa tem prazo perto ou alguém esperando. Se tem, ela é
                urgente. Depois pergunte se ela muda algo que importa para você. Se muda, é
                importante.
              </p>
            </div>
          </section>
          <section className="pg-bloco">
            <h2>E se tudo cair em Fazer agora?</h2>
            <div className="pg-corpo">
              <p>
                Olhe os prazos de novo. O que vence na semana que vem pode ir para Planejar, com dia
                marcado.
              </p>
            </div>
          </section>
          <section className="pg-bloco">
            <h2>Quem criou a matriz de Eisenhower?</h2>
            <div className="pg-corpo">
              <p>
                O nome vem de Dwight Eisenhower, presidente dos Estados Unidos de 1953 a 1961, que
                falava da diferença entre urgente e importante. A grade de quatro partes ficou
                conhecida com o livro Os 7 Hábitos das Pessoas Altamente Eficazes, de Stephen Covey.
              </p>
            </div>
          </section>
        </div>
        <section className="pg-fim">
          <div className="pg-casca">
            <h2>Para não preencher do zero todo dia</h2>
            <p>
              No SmartDayZ, a matriz fica junto da sua agenda, e a tarefa com prazo em até dois dias
              passa a contar como urgente sozinha. A matriz inteira está no plano gratuito, que não
              pede cartão.
            </p>
            <BotaoLink href="/br/quiz" medir className="mt-6">
              Começar grátis
            </BotaoLink>
          </div>
        </section>
      </main>
      <SiteFooter base="/br" lingua="pt" />
    </div>
  );
}
