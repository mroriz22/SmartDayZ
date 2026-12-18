import type { Metadata } from "next";
import { factoryConfig } from "@/factory/config";
import { Entrar } from "@/components/product/conta/entrar";

export const metadata: Metadata = { title: "Entrar · SmartDayZ" };

export default function EntrarBr() {
  return <Entrar lingua="pt" trialDias={factoryConfig.trialDays} />;
}
