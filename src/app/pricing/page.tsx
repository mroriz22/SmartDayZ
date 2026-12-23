import Link from "next/link";
import { factoryConfig } from "@/factory/config";
import { CtaMedido } from "@/components/cta-medido";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("en", "precos", {
  title: "Pricing · SmartDayZ",
  description:
    "SmartDayZ Pro: your planner, daily matrix and energy peak, synced across devices. Start with a free trial, no card needed.",
});

const INCLUI = [
  "Unlimited planner and tasks, with a matrix for every day",
  "Plan around your energy peak, at the hours you do your best work",
  "Daily, weekly and 30-day reports",
  "Sync between computer and phone",
  "Separate planners for personal and work",
];

// O preço em dólar ainda não foi decidido (17/12/2026): a página não mostra valor e o assinar
// fica dentro da agenda, quando um provedor de pagamento estiver ligado (src/lib/billing).
export default function PricingPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-6 py-16">
      <Link href="/" className="text-sm text-slate hover:underline">
        ← back
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">One plan, your whole day in place</h1>
        <p className="text-slate">
          Try it free for {factoryConfig.trialDays} days, no card needed. If it doesn&apos;t fit, just don&apos;t continue.
        </p>
      </div>

      <div className="rounded-card border border-hairline p-6">
        <h2 className="text-lg font-semibold">SmartDayZ Pro</h2>
        <p className="mt-1 text-sm text-slate">
          Free for {factoryConfig.trialDays} days, no card needed. Monthly pricing will be shown here before any charge.
        </p>

        <ul className="mt-5 space-y-2.5">
          {INCLUI.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm text-ink">
              <span aria-hidden="true" className="mt-0.5 text-mist">
                ✓
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <CtaMedido
          href="/login"
          className="mt-6 inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90"
        >
          Start your {factoryConfig.trialDays}-day free trial
        </CtaMedido>

        <p className="mt-3 text-center text-xs text-slate">Cancel anytime from your account.</p>
      </div>

      <p className="text-sm text-slate">
        Already using SmartDayZ?{" "}
        <Link href="/login" className="underline hover:text-ink">
          Sign in to your account
        </Link>
      </p>
    </main>
  );
}
