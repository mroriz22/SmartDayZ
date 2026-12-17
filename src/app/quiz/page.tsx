import type { Metadata } from "next";
import { factoryConfig } from "@/factory/config";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";

export const metadata: Metadata = {
  title: "Build your first day — SmartDayZ",
  description:
    "Four short steps: your hours, your planner, and your first task in the daily matrix. No card needed.",
  robots: { index: true },
};

export default function QuizPage() {
  return <OnboardingFlow trialDias={factoryConfig.trialDays} />;
}
