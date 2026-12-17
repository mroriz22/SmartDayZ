import type { Metadata } from "next";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";

export const metadata: Metadata = {
  title: "Build your first day — SmartDayZ",
  description:
    "Four short steps: your hours, your planner, and your first task in the daily matrix. Free to start.",
  robots: { index: true },
};

export default function QuizPage() {
  return <OnboardingFlow trialDias={diasDeTesteDoAmbiente(process.env)} />;
}
