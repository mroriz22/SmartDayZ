import type { Metadata } from "next";
import Link from "next/link";
import { diasDeTesteDoAmbiente } from "@/lib/billing/nucleo";
import { CtaMedido } from "@/components/cta-medido";
import { PRECO_PRO_BR } from "@/components/product/landing/secoes";

export const metadata: Metadata = {
  title: "Preços · SmartDayZ",
  description: `SmartDayZ Pro por ${PRECO_PRO_BR} por mês: sua agenda, a matriz do dia e o pico de energia, sincronizados entre aparelhos.`,
  alternates: { canonical: "/br/precos", languages: { "en-US": "/pricing", "pt-BR": "/br/precos" } },
};

const INCLUI = [
  "Agenda e tarefas sem limite, com a matriz de cada dia",
  "O dia montado em volta do seu pico de energia, nas horas em que você rende melhor",
  "Relatórios do dia, da semana e dos últimos 30 dias",
  "Sincronia entre computador e celular",
  "Agendas separadas para a vida pessoal e o trabalho",
];

/**
 * Preços da versão BR, em reais, cobrados no cartão pelo Asaas (src/lib/billing/provedores/asaas.ts).
 * Teste grátis com o cartão cadastrado antes (pedido de 17/12/2026): BILLING_TRIAL_DAYS, padrão 7.
 */
export default function PrecosBr() {
  const dias = diasDeTesteDoAmbiente(process.env);
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-6 py-16">
      <Link href="/br" className="text-sm text-slate hover:underline">
        ← voltar
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Um plano, o seu dia inteiro no lugar</h1>
        <p className="text-slate">
          {dias > 0
            ? `Experimente o Pro grátis por ${dias} dias. Você cadastra o cartão para começar, nada é cobrado no teste e avisamos por e-mail antes da primeira cobrança.`
            : "O Pro é uma assinatura mensal no cartão. Cancele quando quiser, na sua conta."}
        </p>
      </div>

      <div className="rounded-card border border-hairline p-6">
        <h2 className="text-lg font-semibold">SmartDayZ Pro</h2>
        <p className="mt-2 flex items-baseline gap-1">
          <span className="text-3xl font-semibold tracking-tight">{PRECO_PRO_BR}</span>
          <span className="text-sm text-slate">/mês</span>
        </p>
        <p className="mt-1 text-sm text-slate">
          {dias > 0 ? `${dias} dias grátis, depois cobrança mensal no cartão até você cancelar.` : "Cobrança mensal no cartão até você cancelar."}{" "}
          O cartão é digitado só na página segura do Asaas.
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
          href="/br/login?modo=cadastro&plano=pro"
          className="mt-6 inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90"
        >
          {dias > 0 ? `Começar os ${dias} dias grátis` : "Assinar o Pro"}
        </CtaMedido>

        <p className="mt-3 text-center text-xs text-slate">
          {dias > 0 ? "Pede o cartão. Cancele antes do fim do teste e você não paga nada." : "Você cancela direto na sua conta."}
        </p>
      </div>

      <p className="text-sm text-slate">
        Já usa o SmartDayZ?{" "}
        <Link href="/br/login" className="underline hover:text-ink">
          Entre na sua conta
        </Link>
      </p>
    </main>
  );
}
