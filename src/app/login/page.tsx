import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { Entrar } from "@/components/product/conta/entrar";

export default function LoginPage() {
  return <Entrar lingua="en" trialDias={diasDeTesteDoAmbiente(process.env)} />;
}
