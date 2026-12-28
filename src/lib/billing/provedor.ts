import type { EventoDeCobranca } from "./nucleo";

/** Preço do Pro no provedor: centavos, moeda ISO (USD, BRL) e intervalo (month). */
export type PrecoDoPro = { centavos: number; moeda: string; intervalo: string };

const INTERVALO_PT: Record<string, string> = { month: "mês", year: "ano", week: "semana", day: "dia" };

/**
 * "$7.99/month" (en-US) ou, em real, "R$ 19,90/mês" (pt-BR, a versão BR). Sem preço, null, e quem
 * mostra escreve sem o valor.
 */
export function precoEmTexto(p: PrecoDoPro | null | undefined): string | null {
  if (!p || !Number.isFinite(p.centavos)) return null;
  const real = (p.moeda || "USD").toUpperCase() === "BRL";
  const valor = new Intl.NumberFormat(real ? "pt-BR" : "en-US", { style: "currency", currency: p.moeda || "USD" })
    .format(p.centavos / 100)
    .replace(/\u00a0/g, " ");
  const intervalo = real ? (INTERVALO_PT[p.intervalo] ?? p.intervalo) : p.intervalo;
  return intervalo ? `${valor}/${intervalo}` : valor;
}

/**
 * O que um provedor de pagamento precisa fazer para vender o Pro.
 *
 * Para ligar um provedor (Stripe, Paddle, ...): escrever `src/lib/billing/provedores/<id>.ts`
 * com este formato, pôr na lista PROVEDORES de `ativo.ts` e definir no Coolify `BILLING_PROVIDER=<id>`
 * mais as chaves dele (a lista fica em `ativo.ts`). O aviso (webhook) do provedor vai em `/api/billing/webhook/<id>`.
 * Nada do núcleo, das rotas nem da agenda muda.
 */
export type ProvedorDeCobranca = {
  /** Nome curto, o mesmo de BILLING_PROVIDER e do fim da URL do webhook. */
  id: string;
  /** Moeda em que o Pro é cobrado (ISO, ex.: USD). */
  moeda: string;
  /** Tem as chaves que precisa no ambiente. */
  configurado(): boolean;
  /**
   * Página do provedor para assinar o Pro com cartão (renovação mensal automática). Com
   * `diasDeTeste` > 0 o cartão é cadastrado agora e a primeira cobrança só vem no fim do teste.
   */
  linkDeAssinatura(args: { userId: string; email: string; nome: string; base: string; diasDeTeste: number }): Promise<string>;
  /** Preço do Pro como está no provedor (para a agenda e os e-mails mostrarem o valor certo). */
  preco?(): Promise<PrecoDoPro | null>;
  /** Para a renovação. O que já foi pago continua valendo até o fim do período. */
  cancelarRenovacao(assinaturaId: string): Promise<void>;
  /**
   * O provedor não avisa que o teste está acabando (o Asaas não tem esse aviso): o app manda o
   * lembrete antes da 1ª cobrança sozinho (lembrarFimDosTestes, de hora em hora).
   */
  lembrarFimDoTesteNoApp?: boolean;
  /** Página do provedor para trocar o cartão da assinatura, se ele tiver. */
  linkDeTrocaDoCartao?(args: { assinaturaId: string; base: string }): Promise<string | null>;
  /**
   * Confere a assinatura do aviso (segredo do webhook) e traduz para eventos do núcleo.
   * Aviso de outro app da mesma conta: `ok: true` com lista vazia (responder 200 para o
   * provedor não reenviar). Aviso falso ou quebrado: `ok: false`.
   */
  lerAviso(req: Request): Promise<{ ok: true; eventos: EventoDeCobranca[] } | { ok: false; status: number; motivo: string }>;
};

/**
 * Provedor ligado agora, ou null. Sem BILLING_PROVIDER (ou "none"), ou com o provedor sem as
 * chaves, a venda do Pro fica desligada (em inglês, a oferta some do site e da agenda: oferta.ts).
 */
export function escolherProvedor(
  env: Record<string, string | undefined>,
  lista: Record<string, ProvedorDeCobranca>,
  /** BILLING_PROVIDER escolhe o da versão em inglês; BILLING_PROVIDER_BR, o da versão BR (/br). */
  variavel: "BILLING_PROVIDER" | "BILLING_PROVIDER_BR" = "BILLING_PROVIDER",
): ProvedorDeCobranca | null {
  const id = (env[variavel] ?? "none").trim().toLowerCase();
  if (!id || id === "none") return null;
  const provedor = lista[id];
  return provedor && provedor.configurado() ? provedor : null;
}
