import type { Metadata } from "next";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { Entrar } from "@/components/product/conta/entrar";

export const metadata: Metadata = { title: "Entrar · SmartDayZ" };

export default function EntrarBr() {
  return <Entrar lingua="pt" trialDias={diasDeTesteDoAmbiente(process.env)} />;
}
