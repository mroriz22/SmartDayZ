import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { Hero, SiteFooter, SiteNav } from "@/components/product/landing/site";
import { ComoFunciona } from "@/components/product/landing/como-funciona";
import { ChamadaFinal, Duvidas, Planos, Recursos, PRECO_PRO_BR } from "@/components/product/landing/secoes";
import { JsonLd } from "@/components/json-ld";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("pt", "home", {
  title: "SmartDayZ: planeje seu dia com a matriz de Eisenhower",
  description:
    "Organize suas tarefas, veja o que é urgente e o que é importante e monte o dia com a matriz de Eisenhower e o seu pico de energia. A decisão final é sempre sua.",
});

/** Landing da versão do Brasil: a mesma da raiz, com os textos em português. */
export default function HomeBr() {
  return (
    <div className="font-display flex flex-1 flex-col bg-canvas text-navy">
      <JsonLd
        dados={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "SmartDayZ",
          applicationCategory: "ProductivityApplication",
          operatingSystem: "Web",
          url: "https://smartdayz.com/br",
          inLanguage: "pt-BR",
          description: metadata.description,
          offers: [
            { "@type": "Offer", name: "SmartDayZ Gratuito", price: "0", priceCurrency: "BRL" },
            {
              "@type": "Offer",
              name: "SmartDayZ Pro",
              price: PRECO_PRO_BR.replace("R$ ", "").replace(",", "."),
              priceCurrency: "BRL",
            },
          ],
        }}
      />
      <SiteNav lingua="pt" />
      <main className="flex flex-col">
        <Hero lingua="pt" />
        <ComoFunciona lingua="pt" />
        <Recursos lingua="pt" />
        <Planos trialDias={diasDeTesteDoAmbiente(process.env)} lingua="pt" />
        <Duvidas lingua="pt" />
        <ChamadaFinal lingua="pt" />
      </main>
      <SiteFooter lingua="pt" />
    </div>
  );
}
