import { factoryConfig } from "@/factory/config";
import { Hero, SiteFooter, SiteNav } from "@/components/product/landing/site";
import { ComoFunciona } from "@/components/product/landing/como-funciona";
import {
  ChamadaFinal,
  Duvidas,
  Planos,
  Recursos,
} from "@/components/product/landing/secoes";
import { JsonLd } from "@/components/json-ld";
import { metaPublica } from "@/lib/seo";

// Lê o interruptor da oferta do Pro com o site no ar (o build não recebe BILLING_PROVIDER).
export const dynamic = "force-dynamic";

/** A mesma landing em português fica em /br (src/app/br/page.tsx). */
export const metadata = metaPublica("en", "home", {
  title: "SmartDayZ: plan your day with direction",
  description:
    "Organize your tasks, see what's urgent and what's important, and plan your day around the Eisenhower matrix and your energy peak. You always make the final call.",
});

/** Landing do SmartDayZ — design de 23/09/2026 (desvios em DESVIOS-LP-ONBOARDING.md). */
export default function HomePage() {
  return (
    <div className="font-display flex flex-1 flex-col bg-canvas text-navy">
      <JsonLd
        dados={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "SmartDayZ",
          applicationCategory: "ProductivityApplication",
          operatingSystem: "Web",
          url: "https://smartdayz.com",
          inLanguage: "en",
          description: metadata.description,
        }}
      />
      <SiteNav />
      <main className="flex flex-col">
        <Hero />
        <ComoFunciona />
        <Recursos />
        <Planos trialDias={factoryConfig.trialDays} />
        <Duvidas />
        <ChamadaFinal />
      </main>
      <SiteFooter />
    </div>
  );
}
