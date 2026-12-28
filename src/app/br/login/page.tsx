import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { Entrar } from "@/components/product/conta/entrar";
import { metaPrivada } from "@/lib/seo";

export const metadata = metaPrivada("Entrar · SmartDayZ");

export default function EntrarBr() {
  return <Entrar lingua="pt" trialDias={diasDeTesteDoAmbiente(process.env)} />;
}
