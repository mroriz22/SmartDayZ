import { createHmac, timingSafeEqual } from "node:crypto";
import type { EventoDeCobranca } from "../nucleo";
import type { PrecoDoPro, ProvedorDeCobranca } from "../provedor";

/**
 * Stripe (decisão da Wanessa em 17/12/2026): assinatura mensal no cartão em USD (Stripe Billing).
 * O cartão é digitado só no Checkout da Stripe; a troca de cartão é pelo Customer Portal; o aviso
 * é o webhook com a assinatura (Stripe-Signature) conferida. Sem SDK: REST com fetch.
 *
 * Ambiente (Coolify):
 *   STRIPE_SECRET_KEY      sk_live_... (ou sk_test_... para testar)
 *   STRIPE_WEBHOOK_SECRET  whsec_... do webhook https://smartdayz.com/api/billing/webhook/stripe
 *   STRIPE_PRICE_ID        price_... do Pro mensal em USD, criado no painel da Stripe
 *   STRIPE_API_URL         opcional: Stripe de mentira nos testes
 *   BILLING_TRIAL_DAYS     opcional: dias de teste grátis com cartão (padrão 7; 0 = cobra na hora)
 *
 * Avisos que o webhook precisa receber: invoice.paid, invoice.payment_failed,
 * customer.subscription.deleted, customer.subscription.trial_will_end e charge.refunded.
 *
 * Teste grátis (17/12/2026): o Checkout pede o cartão e cria a assinatura com trial_period_days;
 * a Stripe cobra sozinha no fim do teste. Cancelar no teste (DELETE) não gera cobrança.
 *
 * A conta da Stripe pode ter outros produtos: só conta o que tem metadata app=smartdayz na
 * assinatura (posta pelo Checkout daqui). O resto responde 200 sem mexer em nada.
 */

export const APP = "smartdayz";
const TOLERANCIA_S = 300;

/** Preço lido da Stripe, guardado por 10 minutos (a agenda pede o estado a cada abertura da conta). */
let precoGuardado: { id: string; valor: PrecoDoPro | null; ate: number } | null = null;

type Metadata = Record<string, string> | null | undefined;
type Ref = string | { id: string } | null | undefined;
type Assinatura = {
  id: string;
  status?: string;
  customer?: Ref;
  metadata?: Metadata;
  trial_end?: number | null;
  cancel_at_period_end?: boolean;
  cancel_at?: number | null;
  items?: { data?: Array<{ quantity?: number; price?: { unit_amount?: number | null; currency?: string } | null }> };
};
type Fatura = {
  id: string;
  amount_paid?: number;
  currency?: string;
  billing_reason?: string;
  subscription?: Ref;
  subscription_details?: { metadata?: Metadata } | null;
  parent?: { subscription_details?: { subscription?: Ref; metadata?: Metadata } | null } | null;
  lines?: { data?: Array<{ period?: { end?: number } }> };
};
type Cobranca = { id: string; refunded?: boolean; invoice?: Ref; payment_intent?: Ref };
export type EventoStripe = { id: string; type: string; data: { object: Record<string, unknown> } };

function chaves() {
  return {
    secreta: process.env.STRIPE_SECRET_KEY?.trim() ?? "",
    webhook: process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "",
    preco: process.env.STRIPE_PRICE_ID?.trim() ?? "",
  };
}

function baseDaApi(): string {
  return (process.env.STRIPE_API_URL?.trim() || "https://api.stripe.com").replace(/\/$/, "");
}

function formulario(dados: Record<string, string | number | boolean | null | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(dados)) if (v !== undefined && v !== null) p.append(k, String(v));
  return p.toString();
}

export class StripeErro extends Error {
  status: number;
  codigo: string | null;
  constructor(status: number, mensagem: string, codigo: string | null) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

async function stripe<T>(
  metodo: "GET" | "POST" | "DELETE",
  caminho: string,
  dados?: Record<string, string | number | boolean | null | undefined>,
): Promise<T> {
  const { secreta } = chaves();
  if (!secreta) throw new StripeErro(0, "STRIPE_SECRET_KEY ausente", null);
  const query = metodo === "GET" && dados ? `?${formulario(dados)}` : "";
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 15_000);
  try {
    const r = await fetch(`${baseDaApi()}${caminho}${query}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${secreta}`,
        ...(metodo === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      },
      body: metodo === "POST" && dados ? formulario(dados) : undefined,
      signal: ac.signal,
    });
    const corpo = (await r.json().catch(() => ({}))) as { error?: { message?: string; code?: string } };
    if (!r.ok) throw new StripeErro(r.status, `Stripe ${r.status}: ${corpo.error?.message ?? "erro"}`, corpo.error?.code ?? null);
    return corpo as T;
  } finally {
    clearTimeout(t);
  }
}

/** Confere o cabeçalho Stripe-Signature (t=...,v1=...) com o segredo do webhook. */
export function conferirAssinatura(
  corpo: string,
  cabecalho: string | null,
  segredo: string,
  agoraS: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!cabecalho || !segredo) return false;
  let t = "";
  const assinaturas: string[] = [];
  for (const parte of cabecalho.split(",")) {
    const i = parte.indexOf("=");
    if (i < 0) continue;
    const k = parte.slice(0, i).trim();
    const v = parte.slice(i + 1).trim();
    if (k === "t") t = v;
    else if (k === "v1") assinaturas.push(v);
  }
  const ts = Number(t);
  if (!t || !Number.isFinite(ts) || Math.abs(agoraS - ts) > TOLERANCIA_S || assinaturas.length === 0) return false;
  const esperado = Buffer.from(createHmac("sha256", segredo).update(`${t}.${corpo}`).digest("hex"), "hex");
  return assinaturas.some((s) => {
    const b = Buffer.from(s, "hex");
    return b.length === esperado.length && timingSafeEqual(b, esperado);
  });
}

function idDe(ref: Ref): string | null {
  if (!ref) return null;
  return typeof ref === "string" ? ref : ref.id ?? null;
}

// A Stripe mudou onde a fatura guarda a assinatura (versão 2025 "basil": invoice.parent).
// Lê dos dois jeitos, porque o formato do aviso segue a versão do webhook no painel.
function assinaturaDaFatura(f: Fatura): string | null {
  return idDe(f.subscription) ?? idDe(f.parent?.subscription_details?.subscription);
}

function metadataDaFatura(f: Fatura): Metadata {
  return f.subscription_details?.metadata ?? f.parent?.subscription_details?.metadata ?? null;
}

function usuarioDe(meta: Metadata): string | null {
  return meta && meta.app === APP && meta.smartdayz_user ? meta.smartdayz_user : null;
}

async function usuarioDaAssinatura(id: string): Promise<string | null> {
  const s = await stripe<Assinatura>("GET", `/v1/subscriptions/${encodeURIComponent(id)}`);
  return usuarioDe(s.metadata);
}

async function usuarioDaFatura(f: Fatura, assinaturaId: string): Promise<string | null> {
  const meta = metadataDaFatura(f);
  // metadata presente e de outro app: nem consulta a Stripe.
  if (meta && Object.keys(meta).length > 0) return usuarioDe(meta);
  return usuarioDaAssinatura(assinaturaId);
}

async function faturaDoPagamento(paymentIntent: string | null): Promise<string | null> {
  if (!paymentIntent) return null;
  try {
    const r = await stripe<{ data?: Array<{ invoice?: Ref }> }>("GET", "/v1/invoice_payments", {
      "payment[type]": "payment_intent",
      "payment[payment_intent]": paymentIntent,
    });
    return idDe(r.data?.[0]?.invoice);
  } catch {
    return null;
  }
}

/** Traduz um aviso da Stripe para os eventos do núcleo (lista vazia = nada a fazer). */
export async function traduzir(evento: EventoStripe): Promise<EventoDeCobranca[]> {
  const o = evento.data?.object ?? {};
  switch (evento.type) {
    case "invoice.paid": {
      const f = o as unknown as Fatura;
      const sub = assinaturaDaFatura(f);
      if (!sub) return [];
      const userId = await usuarioDaFatura(f, sub);
      if (!userId) return [];
      const fim = Math.max(0, ...(f.lines?.data ?? []).map((l) => l.period?.end ?? 0));
      let fimDoPeriodo = fim > 0 ? new Date(fim * 1000) : null;
      let teste = false;
      if (f.billing_reason === "subscription_create" && (f.amount_paid ?? 0) === 0) {
        // Fatura de 0 ao assinar = começo do teste grátis. Confere na assinatura (um cupom de 100%
        // também dá fatura de 0 e não é teste) e usa o fim do teste dela.
        const s = await stripe<Assinatura>("GET", `/v1/subscriptions/${encodeURIComponent(sub)}`);
        if (s.status === "trialing" && s.trial_end) {
          teste = true;
          fimDoPeriodo = new Date(s.trial_end * 1000);
        }
      }
      return [
        {
          tipo: "pago",
          eventoId: evento.id,
          userId,
          pagamentoId: f.id,
          assinaturaId: sub,
          fimDoPeriodo,
          valorCentavos: typeof f.amount_paid === "number" ? f.amount_paid : null,
          moeda: f.currency ? f.currency.toUpperCase() : null,
          teste,
        },
      ];
    }
    case "customer.subscription.trial_will_end": {
      // A Stripe manda 3 dias antes do fim do teste: vira o e-mail que avisa da primeira cobrança.
      const s = o as unknown as Assinatura;
      const userId = usuarioDe(s.metadata);
      if (!userId || !s.trial_end) return [];
      const item = s.items?.data?.[0];
      const unitario = item?.price?.unit_amount;
      return [
        {
          tipo: "teste_acabando",
          eventoId: evento.id,
          userId,
          assinaturaId: s.id,
          fimDoTeste: new Date(s.trial_end * 1000),
          valorCentavos: typeof unitario === "number" ? unitario * (item?.quantity ?? 1) : null,
          moeda: item?.price?.currency ? item.price.currency.toUpperCase() : null,
          renovacaoCancelada:
            s.status === "canceled" || Boolean(s.cancel_at_period_end) || (s.cancel_at != null && s.cancel_at <= s.trial_end),
        },
      ];
    }
    case "invoice.payment_failed": {
      const f = o as unknown as Fatura;
      const sub = assinaturaDaFatura(f);
      if (!sub) return [];
      const userId = await usuarioDaFatura(f, sub);
      return userId ? [{ tipo: "recusado", eventoId: evento.id, userId, pagamentoId: f.id, assinaturaId: sub }] : [];
    }
    case "customer.subscription.deleted": {
      const s = o as unknown as Assinatura;
      const userId = usuarioDe(s.metadata);
      return userId ? [{ tipo: "assinatura_encerrada", eventoId: evento.id, userId, assinaturaId: s.id }] : [];
    }
    case "charge.refunded": {
      const c = o as unknown as Cobranca;
      if (!c.refunded) return []; // estorno parcial não corta o Pro
      const faturaId = idDe(c.invoice) ?? (await faturaDoPagamento(idDe(c.payment_intent)));
      if (!faturaId) return [];
      const f = await stripe<Fatura>("GET", `/v1/invoices/${encodeURIComponent(faturaId)}`);
      const sub = assinaturaDaFatura(f);
      if (!sub) return [];
      const userId = await usuarioDaFatura(f, sub);
      return userId ? [{ tipo: "estornado", eventoId: evento.id, userId, pagamentoId: f.id }] : [];
    }
    default:
      return [];
  }
}

export const provedorStripe: ProvedorDeCobranca = {
  id: "stripe",
  moeda: "USD",

  configurado() {
    const c = chaves();
    return Boolean(c.secreta && c.webhook && c.preco);
  },

  async linkDeAssinatura({ userId, email, base, diasDeTeste }) {
    const teste = Number.isFinite(diasDeTeste) ? Math.max(0, Math.floor(diasDeTeste)) : 0;
    const sessao = await stripe<{ url?: string }>("POST", "/v1/checkout/sessions", {
      mode: "subscription",
      "line_items[0][price]": chaves().preco,
      "line_items[0][quantity]": 1,
      // O cartão é pedido sempre, com ou sem teste: sem cartão não há teste (Wanessa, 17/12/2026).
      payment_method_collection: "always",
      client_reference_id: userId,
      customer_email: email,
      "metadata[app]": APP,
      "metadata[smartdayz_user]": userId,
      "subscription_data[metadata][app]": APP,
      "subscription_data[metadata][smartdayz_user]": userId,
      ...(teste > 0
        ? {
            "subscription_data[trial_period_days]": teste,
            // Sem cartão no fim do teste (não deveria acontecer com "always"): cancela, não abre fatura.
            "subscription_data[trial_settings][end_behavior][missing_payment_method]": "cancel",
          }
        : {}),
      // Aviso de renovação automática ao lado do botão de pagar (exigência das leis de assinatura dos EUA).
      "custom_text[submit][message]":
        teste > 0
          ? `Free for ${teste} days. When the trial ends, your card is charged automatically, then every month until you cancel. Cancel anytime during the trial from your SmartDayZ account and you won't be charged.`
          : "Your card is charged today, then every month until you cancel. Cancel anytime from your SmartDayZ account.",
      success_url: `${base}/app?pro=${teste > 0 ? "teste" : "ok"}`,
      cancel_url: `${base}/app?pro=cancelado`,
    });
    if (!sessao.url) throw new Error("Stripe não devolveu a página do Checkout");
    return sessao.url;
  },

  async preco() {
    const id = chaves().preco;
    if (!id) return null;
    if (precoGuardado && precoGuardado.id === id && precoGuardado.ate > Date.now()) return precoGuardado.valor;
    try {
      const p = await stripe<{ unit_amount?: number | null; currency?: string; recurring?: { interval?: string } | null }>(
        "GET",
        `/v1/prices/${encodeURIComponent(id)}`,
      );
      const valor =
        typeof p.unit_amount === "number"
          ? { centavos: p.unit_amount, moeda: (p.currency ?? "usd").toUpperCase(), intervalo: p.recurring?.interval ?? "month" }
          : null;
      precoGuardado = { id, valor, ate: Date.now() + 10 * 60_000 };
      return valor;
    } catch (e) {
      console.error("[billing:stripe] preço do Pro", e instanceof Error ? e.message : e);
      return null;
    }
  },

  async cancelarRenovacao(assinaturaId) {
    // Cancela já na Stripe (sem estorno, sem proporcional). O acesso pago segue pelo fim do
    // período gravado aqui, como combinado: cancelar mantém o Pro até o fim do mês pago.
    try {
      await stripe("DELETE", `/v1/subscriptions/${encodeURIComponent(assinaturaId)}`);
    } catch (e) {
      const s = await stripe<Assinatura>("GET", `/v1/subscriptions/${encodeURIComponent(assinaturaId)}`).catch(() => null);
      if (s?.status === "canceled") return;
      throw e;
    }
  },

  async linkDeTrocaDoCartao({ assinaturaId, base }) {
    const s = await stripe<Assinatura>("GET", `/v1/subscriptions/${encodeURIComponent(assinaturaId)}`);
    const cliente = idDe(s.customer);
    if (!cliente) return null;
    const portal = await stripe<{ url?: string }>("POST", "/v1/billing_portal/sessions", {
      customer: cliente,
      return_url: `${base}/app`,
    });
    return portal.url ?? null;
  },

  async lerAviso(req) {
    const { webhook } = chaves();
    if (!webhook) return { ok: false, status: 503, motivo: "webhook not configured" };
    const corpo = await req.text();
    if (!conferirAssinatura(corpo, req.headers.get("stripe-signature"), webhook)) {
      return { ok: false, status: 400, motivo: "invalid signature" };
    }
    let evento: EventoStripe;
    try {
      evento = JSON.parse(corpo) as EventoStripe;
    } catch {
      return { ok: false, status: 400, motivo: "invalid payload" };
    }
    // Erro da API da Stripe aqui sobe como 500: a Stripe reenvia o aviso depois.
    return { ok: true, eventos: await traduzir(evento) };
  },
};
