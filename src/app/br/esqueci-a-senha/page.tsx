import type { Metadata } from "next";
import { EsqueciSenha } from "@/components/product/conta/senha";

export const metadata: Metadata = { title: "Esqueci a senha · SmartDayZ" };

export default function EsqueciBr() {
  return <EsqueciSenha lingua="pt" />;
}
