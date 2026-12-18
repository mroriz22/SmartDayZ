import Link from "next/link";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { CtaMedido } from "@/components/cta-medido";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("en", "precos", {
  title: "Pricing · SmartDayZ",
  description:
    "SmartDayZ Pro: your planner, daily matrix and energy peak, synced across devices. Start with a 7-day free trial and cancel anytime.",
});

const INCLUI = [
  "Unlimited planner and tasks, with a matrix for every day",
  "Plan around your energy peak, at the hours you do your best work",
  "Daily, weekly and 30-day reports",
  "Sync between computer and phone",
  "Separate planners for personal and work",
];

// O preço em dólar ainda não foi decidido (17/12/2026): a página não mostra valor; ele aparece na
// agenda (lido da Stripe) e na página de pagamento da Stripe antes de a pessoa confirmar.
// Teste grátis com o cartão cadastrado antes (pedido de 17/12/2026): BILLING_TRIAL_DAYS, padrão 7.
const DIAS = diasDeTesteDoAmbiente(process.env);

export default function PricingPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-6 py-16">
      <Link href="/" className="text-sm text-slate hover:underline">
        ← back
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">One plan, your whole day in place</h1>
        <p className="text-slate">
          {DIAS > 0
            ? `Try Pro free for ${DIAS} days. You add a card to start, nothing is charged during the trial, and we email you before the first charge.`
            : "Pro is a monthly subscription. Cancel anytime from your account."}
        </p>
      </div>

      <div className="rounded-card border border-hairline p-6">
        <h2 className="text-lg font-semibold">SmartDayZ Pro</h2>
        <p className="mt-1 text-sm text-slate">
          {DIAS > 0 ? `Free for ${DIAS} days, then billed monthly until you cancel. ` : "Billed monthly until you cancel. "}
          You see the price on Stripe&apos;s secure payment page before you confirm.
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
          href="/login?modo=cadastro&plano=pro"
          className="mt-6 inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90"
        >
          {DIAS > 0 ? `Start your ${DIAS}-day free trial` : "Get Pro"}
        </CtaMedido>

        <p className="mt-3 text-center text-xs text-slate">
          {DIAS > 0 ? "Card required. Cancel before the trial ends and you pay nothing." : "Cancel anytime from your account."}
        </p>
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
