import Link from "next/link";
import { factoryConfig } from "@/factory/config";
import { CtaMedido } from "@/components/cta-medido";
import { GRATUITO } from "@/components/product/landing/secoes";
import { ofereceOPro } from "@/lib/billing/oferta";
import { metaPublica } from "@/lib/seo";

// Lê o interruptor da oferta do Pro com o site no ar (o build não recebe BILLING_PROVIDER).
export const dynamic = "force-dynamic";

export const metadata = metaPublica("en", "precos", {
  title: "Pricing · SmartDayZ",
  description: ofereceOPro("en")
    ? "SmartDayZ Pro: your planner, daily matrix and energy peak, synced across devices. Start with a free trial, no card needed."
    : "SmartDayZ is free for now: your daily planner, your tasks, the full Eisenhower matrix and your energy peak.",
});

const INCLUI = [
  "Unlimited planner and tasks, with a matrix for every day",
  "Your energy peak highlighted in the planner, estimated from your sleep times",
  "Daily, weekly and 30-day reports",
  "Sync between computer and phone, with reminders on time",
  "Separate planners for personal and work",
];

// O preço em dólar ainda não foi decidido (17/12/2026): a página não mostra valor e o assinar
// fica dentro da agenda, quando um provedor de pagamento estiver ligado (src/lib/billing).
export default function PricingPage() {
  const oferta = ofereceOPro("en");
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-6 py-16">
      <Link href="/" className="text-sm text-slate hover:underline">
        ← back
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          {oferta ? "One plan, your whole day in place" : "SmartDayZ is free for now"}
        </h1>
        <p className="text-slate">
          {oferta
            ? `Try it free for ${factoryConfig.trialDays} days, no card needed. If it doesn’t fit, just don’t continue.`
            : "Open your planner and start. You don’t need an account."}
        </p>
      </div>

      <div className="rounded-card border border-hairline p-6">
        <h2 className="text-lg font-semibold">{oferta ? "SmartDayZ Pro" : "What you get"}</h2>
        {oferta ? (
          <p className="mt-1 text-sm text-slate">
            Free for {factoryConfig.trialDays} days, no card needed. Monthly pricing will be shown here before any charge.
          </p>
        ) : null}

        <ul className="mt-5 space-y-2.5">
          {(oferta ? INCLUI : [...GRATUITO, "Your energy peak highlighted every day"]).map((item) => (
            <li key={item} className="flex gap-2.5 text-sm text-ink">
              <span aria-hidden="true" className="mt-0.5 text-mist">
                ✓
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <CtaMedido
          href={oferta ? "/login" : "/quiz"}
          className="mt-6 inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90"
        >
          {oferta ? `Start your ${factoryConfig.trialDays}-day free trial` : "Start for free"}
        </CtaMedido>

        {oferta ? <p className="mt-3 text-center text-xs text-slate">Cancel anytime from your account.</p> : null}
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
