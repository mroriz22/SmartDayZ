import type { Metadata } from "next";
import { factoryConfig } from "@/factory/config";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";

export const metadata: Metadata = {
  title: "Monte seu primeiro dia · SmartDayZ",
  description:
    "Quatro passos curtos: seus horários, sua agenda e a primeira tarefa na matriz do dia. Sem cartão.",
  alternates: { canonical: "/br/quiz", languages: { "en-US": "/quiz", "pt-BR": "/br/quiz" } },
};

export default function QuizBr() {
  return <OnboardingFlow trialDias={factoryConfig.trialDays} lingua="pt" />;
}
