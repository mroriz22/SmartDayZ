import Link from "next/link";
import { factoryConfig } from "@/factory/config";
import { asaasLigado } from "@/lib/asaas/api";
import { CtaMedido } from "@/components/cta-medido";

export const metadata = {
  title: "Planos · SmartDayZ",
  description:
    "SmartDayZ Pro: agenda, matriz do dia e aproveitamento do seu pico de energia, com sincronia entre aparelhos. 7 dias de teste, sem cartão.",
};

const INCLUI = [
  "Agenda e tarefas ilimitadas, com a matriz de cada dia",
  "Aproveitamento do seu pico de energia, no horário em que você rende",
  "Relatório do dia, da semana e dos últimos 30 dias",
  "Sincronia entre computador e celular",
  "Agendas separadas: pessoal e trabalho",
];

export default function PricingPage() {
  // Com o Pro pelo Asaas, o assinar fica dentro da agenda (o link da Quack não vale mais).
  const url = asaasLigado() ? "" : factoryConfig.checkoutUrl;
  return (
    <main className="mx-auto flex min-h-full w-full max-w-lg flex-col gap-6 px-6 py-16">
      <Link href="/" className="text-sm text-slate hover:underline">
        ← voltar
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Um plano, o dia inteiro no lugar</h1>
        <p className="text-slate">
          São {factoryConfig.trialDays} dias de teste sem cartão. Se não fizer sentido, é só não continuar.
        </p>
      </div>

      <div className="rounded-card border border-hairline p-6">
        <h2 className="text-lg font-semibold">SmartDayZ Pro</h2>
        <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">
          R$14,90<span className="text-base font-medium text-slate">/mês</span>
        </p>
        <p className="mt-1 text-sm text-slate">
          Grátis por {factoryConfig.trialDays} dias, sem cartão. Depois R$14,90/mês.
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

        {/* O teste grátis é sempre o caminho principal, como a página promete. Assinar
            direto fica como segunda opção, só quando o link do checkout existe. */}
        <CtaMedido
          href="/login"
          className="mt-6 inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90"
        >
          Começar o teste de {factoryConfig.trialDays} dias
        </CtaMedido>

        <p className="mt-3 text-center text-xs text-slate">
          Cancele quando quiser, direto na sua conta.
        </p>

        {url ? (
          <p className="mt-4 border-t border-hairline pt-4 text-center text-sm text-slate">
            Prefere assinar já?{" "}
            <CtaMedido
              href={url}
              evento="checkout_iniciado"
              dados={{ plano: "pro", valor: 14.9 }}
              className="font-medium text-ink underline hover:opacity-80"
            >
              Assinar o Pro por R$14,90/mês
            </CtaMedido>
          </p>
        ) : null}
      </div>

      <p className="text-sm text-slate">
        Já usa o SmartDayZ?{" "}
        <Link href="/login" className="underline hover:text-ink">
          Entrar na sua conta
        </Link>
      </p>
    </main>
  );
}
