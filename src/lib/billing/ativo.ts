import { escolherProvedor, type ProvedorDeCobranca } from "./provedor";
import { provedorStripe } from "./provedores/stripe";

/** Provedores disponíveis. A Wanessa escolheu a Stripe em 17/12/2026 (ver docs/cobranca.md). */
export const PROVEDORES: Record<string, ProvedorDeCobranca> = { stripe: provedorStripe };

/** Provedor ligado agora (BILLING_PROVIDER + chaves no ambiente), ou null. */
export function provedorAtivo(env: Record<string, string | undefined> = process.env): ProvedorDeCobranca | null {
  return escolherProvedor(env, PROVEDORES);
}
