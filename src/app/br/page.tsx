import type { Metadata } from "next";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { Hero, SiteFooter, SiteNav } from "@/components/product/landing/site";
import { ComoFunciona } from "@/components/product/landing/como-funciona";
import { ChamadaFinal, Duvidas, Planos, Recursos } from "@/components/product/landing/secoes";

export const metadata: Metadata = {
  alternates: { canonical: "/br", languages: { "en-US": "/", "pt-BR": "/br" } },
};

/** Landing da versão do Brasil: a mesma da raiz, com os textos em português. */
export default function HomeBr() {
  return (
    <div className="font-display flex flex-1 flex-col bg-canvas text-navy">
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
