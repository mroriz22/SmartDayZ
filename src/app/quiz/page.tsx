import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { OnboardingFlow } from "@/components/product/onboarding/onboarding-flow";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("en", "quiz", {
  title: "Build your first day — SmartDayZ",
  description:
    "Four short steps: your hours, your planner, and your first task in the daily matrix. Free to start.",
});

export default function QuizPage() {
  return <OnboardingFlow trialDias={diasDeTesteDoAmbiente(process.env)} />;
}
