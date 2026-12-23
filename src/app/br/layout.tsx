import type { Metadata } from "next";
import { IdiomaDaPagina } from "@/components/product/lingua/idioma-da-pagina";

/**
 * Versão do Brasil (smartdayz.com/br): as mesmas telas da versão de fora, em português.
 * O layout raiz é um só e já sai com lang="pt-BR" em /br (src/proxy.ts); aqui ficam os textos de
 * compartilhamento em português e a troca de língua na navegação sem recarregar. A agenda em português (/br/app) é um HTML à parte (next.config.ts).
 */

const title = "SmartDayZ: planeje seu dia com direção";
const description =
  "Organize suas tarefas, veja o que é urgente e o que é importante e monte o dia com a matriz de Eisenhower e o seu pico de energia. A decisão final é sempre sua.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    alternateLocale: ["en_US"],
    url: "/br",
    siteName: "SmartDayZ",
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
  manifest: "/manifest-br.webmanifest",
};

export default function LayoutBr({ children }: { children: React.ReactNode }) {
  return (
    <div lang="pt-BR" className="contents">
      <IdiomaDaPagina lingua="pt" />
      {children}
    </div>
  );
}
