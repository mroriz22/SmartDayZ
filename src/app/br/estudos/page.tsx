import { Estudos } from "@/components/product/estudos";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("pt", "estudos", {
  title: "Os estudos por trás do SmartDayZ",
  description:
    "Como o quiz acha o seu pico de energia, quais pesquisas usamos, o que elas não garantem e o que é escolha nossa.",
});

export default function EstudosBr() {
  return <Estudos lingua="pt" />;
}
