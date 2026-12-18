import type { Metadata } from "next";
import { NovaSenha } from "@/components/product/conta/senha";

export const metadata: Metadata = { title: "Senha nova · SmartDayZ", robots: { index: false } };

export default function NovaSenhaBr() {
  return <NovaSenha lingua="pt" />;
}
