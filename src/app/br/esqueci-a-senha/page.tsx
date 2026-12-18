import { EsqueciSenha } from "@/components/product/conta/senha";
import { metaPrivada } from "@/lib/seo";

export const metadata = metaPrivada("Esqueci a senha · SmartDayZ");

export default function EsqueciBr() {
  return <EsqueciSenha lingua="pt" />;
}
