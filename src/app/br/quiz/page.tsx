import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("pt", "quiz", {
  title: "Monte seu primeiro dia · SmartDayZ",
  description:
    "Quatro passos curtos: seus horários, sua agenda e a primeira tarefa na matriz do dia. Grátis para começar.",
});

export default function QuizBr() {
  return <OnboardingFlow trialDias={diasDeTesteDoAmbiente(process.env)} lingua="pt" />;
}
