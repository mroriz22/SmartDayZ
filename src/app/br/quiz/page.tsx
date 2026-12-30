import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("pt", "quiz", {
  title: "Monte seu primeiro dia · SmartDayZ",
  description:
    "Quatro passos curtos: seu sono, sua agenda e a primeira tarefa na matriz do dia. Grátis para começar.",
});

/** `?refazer=1` vem do perfil da agenda: só as perguntas do pico. */
export default async function QuizBr({ searchParams }: { searchParams: Promise<{ refazer?: string }> }) {
  const { refazer } = await searchParams;
  return <OnboardingFlow trialDias={diasDeTesteDoAmbiente(process.env)} lingua="pt" refazer={refazer === "1"} />;
}
