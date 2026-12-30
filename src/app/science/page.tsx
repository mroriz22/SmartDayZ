import { Estudos } from "@/components/product/estudos";
import { metaPublica } from "@/lib/seo";

// O menu desta casca muda com a oferta do Pro, lida com o site no ar (o build não recebe BILLING_PROVIDER).
export const dynamic = "force-dynamic";

export const metadata = metaPublica("en", "estudos", {
  title: "The studies behind SmartDayZ",
  description:
    "How the quiz finds your energy peak, which research we use, what it doesn't guarantee and what is our own choice.",
});

export default function SciencePage() {
  return <Estudos lingua="en" />;
}
