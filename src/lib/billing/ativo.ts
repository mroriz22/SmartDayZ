import type { Lingua } from "@/lib/lingua";
import { escolherProvedor, type ProvedorDeCobranca } from "./provedor";
import { provedorStripe } from "./provedores/stripe";
import { criarProvedorAsaas } from "./provedores/asaas";
import { vinculosAsaas } from "./vinculos-asaas";
import { PRO_BR_CENTAVOS } from "./preco-br";

/**
 * Provedores disponíveis. Versão em inglês: Stripe, em USD (decisão da Wanessa em 17/12/2026).
 * Versão BR (/br): Asaas, em real, na conta do Asaas dela (18/12/2026). Ver docs/cobranca.md.
 */
export const PROVEDORES: Record<string, ProvedorDeCobranca> = {
  stripe: provedorStripe,
  asaas: criarProvedorAsaas(vinculosAsaas, PRO_BR_CENTAVOS),
};

/**
 * Provedor ligado agora para a versão, ou null: BILLING_PROVIDER escolhe o da versão em inglês e
 * BILLING_PROVIDER_BR o da versão BR, cada um com as chaves dele no ambiente.
 */
export function provedorAtivo(
  lingua: Lingua = "en",
  env: Record<string, string | undefined> = process.env,
): ProvedorDeCobranca | null {
  return escolherProvedor(env, PROVEDORES, lingua === "pt" ? "BILLING_PROVIDER_BR" : "BILLING_PROVIDER");
}

/** Os provedores ligados nas duas versões (avisos, cancelamento e troca de cartão de quem já assina). */
export function provedoresLigados(env: Record<string, string | undefined> = process.env): ProvedorDeCobranca[] {
  const lista = [provedorAtivo("en", env), provedorAtivo("pt", env)].filter((p): p is ProvedorDeCobranca => Boolean(p));
  return lista.filter((p, i) => lista.findIndex((q) => q.id === p.id) === i);
}

/** A língua dos e-mails e das mensagens de quem assina por este provedor (real = versão BR). */
export function linguaDoProvedor(id: string): Lingua {
  return PROVEDORES[id]?.moeda === "BRL" ? "pt" : "en";
}
