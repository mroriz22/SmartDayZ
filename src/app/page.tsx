import type { Metadata } from "next";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { Hero, SiteFooter, SiteNav } from "@/components/product/landing/site";
import { ComoFunciona } from "@/components/product/landing/como-funciona";
import {
  ChamadaFinal,
  Duvidas,
  Planos,
  Recursos,
} from "@/components/product/landing/secoes";

/** A mesma landing em português fica em /br (src/app/br/page.tsx). */
export const metadata: Metadata = {
  alternates: { canonical: "/", languages: { "en-US": "/", "pt-BR": "/br" } },
};

/** Landing do SmartDayZ — design de 23/09/2026 (desvios em DESVIOS-LP-ONBOARDING.md). */
export default function HomePage() {
  return (
    <div className="font-display flex flex-1 flex-col bg-canvas text-navy">
      <SiteNav />
      <main className="flex flex-col">
        <Hero />
        <ComoFunciona />
        <Recursos />
        <Planos trialDias={diasDeTesteDoAmbiente(process.env)} />
        <Duvidas />
        <ChamadaFinal />
      </main>
      <SiteFooter />
    </div>
  );
}
