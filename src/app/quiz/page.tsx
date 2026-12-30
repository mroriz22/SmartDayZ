import { factoryConfig } from "@/factory/config";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";
import { ofereceOPro } from "@/lib/billing/oferta";
import { metaPublica } from "@/lib/seo";

// Lê o interruptor da oferta do Pro com o site no ar (o build não recebe BILLING_PROVIDER).
export const dynamic = "force-dynamic";

export const metadata = metaPublica("en", "quiz", {
  title: "Build your first day — SmartDayZ",
  description:
    "Four short steps: your sleep times, your planner, and your first task in the daily matrix. Free to use.",
});

/** `?refazer=1` vem do perfil da agenda: só as perguntas do pico. */
export default async function QuizPage({ searchParams }: { searchParams: Promise<{ refazer?: string }> }) {
  const { refazer } = await searchParams;
  return (
    <OnboardingFlow trialDias={factoryConfig.trialDays} oferecePro={ofereceOPro("en")} refazer={refazer === "1"} />
  );
}
