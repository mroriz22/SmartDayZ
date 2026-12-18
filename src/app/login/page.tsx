import { factoryConfig } from "@/factory/config";
import { Entrar } from "@/components/product/conta/entrar";

export default function LoginPage() {
  return <Entrar lingua="en" trialDias={factoryConfig.trialDays} />;
}
