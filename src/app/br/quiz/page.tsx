import type { Metadata } from "next";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";

export const metadata: Metadata = {
  title: "Monte seu primeiro dia · SmartDayZ",
  description:
    "Quatro passos curtos: seus horários, sua agenda e a primeira tarefa na matriz do dia. Grátis para começar.",
  alternates: { canonical: "/br/quiz", languages: { "en-US": "/quiz", "pt-BR": "/br/quiz" } },
};

export default function QuizBr() {
  return <OnboardingFlow trialDias={diasDeTesteDoAmbiente(process.env)} lingua="pt" />;
}
