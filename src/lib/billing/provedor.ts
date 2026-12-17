import type { EventoDeCobranca } from "./nucleo";

/**
 * O que um provedor de pagamento precisa fazer para vender o Pro.
 *
 * Para ligar um provedor (Stripe, Paddle, ...): escrever `src/lib/billing/provedores/<id>.ts`
 * com este formato, pôr na lista PROVEDORES abaixo e definir no Coolify `BILLING_PROVIDER=<id>`
 * mais as chaves dele. O aviso (webhook) do provedor vai em `/api/billing/webhook/<id>`.
 * Nada do núcleo, das rotas nem da agenda muda.
 */
export type ProvedorDeCobranca = {
  /** Nome curto, o mesmo de BILLING_PROVIDER e do fim da URL do webhook. */
  id: string;
  /** Moeda em que o Pro é cobrado (ISO, ex.: USD). */
  moeda: string;
  /** Tem as chaves que precisa no ambiente. */
  configurado(): boolean;
  /** Página do provedor para assinar o Pro com cartão (renovação mensal automática). */
  linkDeAssinatura(args: { userId: string; email: string; nome: string; base: string }): Promise<string>;
  /** Para a renovação. O que já foi pago continua valendo até o fim do período. */
  cancelarRenovacao(assinaturaId: string): Promise<void>;
  /** Página do provedor para trocar o cartão da assinatura, se ele tiver. */
  linkDeTrocaDoCartao?(args: { assinaturaId: string; base: string }): Promise<string | null>;
  /**
   * Confere a assinatura do aviso (segredo do webhook) e traduz para eventos do núcleo.
   * Aviso de outro app da mesma conta: `ok: true` com lista vazia (responder 200 para o
   * provedor não reenviar). Aviso falso ou quebrado: `ok: false`.
   */
  lerAviso(req: Request): Promise<{ ok: true; eventos: EventoDeCobranca[] } | { ok: false; status: number; motivo: string }>;
};

/** Provedores disponíveis. Vazio até a Wanessa escolher um (ver docs/cobranca.md). */
export const PROVEDORES: Record<string, ProvedorDeCobranca> = {};

/**
 * Provedor ligado agora, ou null. Sem BILLING_PROVIDER (ou "none"), ou com o provedor sem as
 * chaves, a venda do Pro fica desligada e a agenda mostra "Payments are being set up".
 */
export function provedorAtivo(
  env: Record<string, string | undefined> = process.env,
  lista: Record<string, ProvedorDeCobranca> = PROVEDORES,
): ProvedorDeCobranca | null {
  const id = (env.BILLING_PROVIDER ?? "none").trim().toLowerCase();
  if (!id || id === "none") return null;
  const provedor = lista[id];
  return provedor && provedor.configurado() ? provedor : null;
}
