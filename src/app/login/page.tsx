import { factoryConfig } from "@/factory/config";
import { Entrar } from "@/components/product/conta/entrar";
import { metaPrivada } from "@/lib/seo";

export const metadata = metaPrivada("Log in · SmartDayZ");

export default function LoginPage() {
  return <Entrar lingua="en" trialDias={factoryConfig.trialDays} />;
}
