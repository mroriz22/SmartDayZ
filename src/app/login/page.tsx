import { factoryConfig } from "@/factory/config";
import { Entrar } from "@/components/product/conta/entrar";
import { ofereceOPro } from "@/lib/billing/oferta";
import { metaPrivada } from "@/lib/seo";

// Lê o interruptor da oferta do Pro com o site no ar (o build não recebe BILLING_PROVIDER).
export const dynamic = "force-dynamic";

export const metadata = metaPrivada("Log in · SmartDayZ");

export default function LoginPage() {
  return <Entrar lingua="en" trialDias={factoryConfig.trialDays} oferecePro={ofereceOPro("en")} />;
}
