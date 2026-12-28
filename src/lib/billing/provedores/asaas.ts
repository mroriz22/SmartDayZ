import { timingSafeEqual } from "node:crypto";
import type { EventoDeCobranca } from "../nucleo";
import type { PrecoDoPro, ProvedorDeCobranca } from "../provedor";

/**
 * Asaas: a cobrança do Pro na versão BR (/br), em real, na conta do Asaas da Wanessa ("usa a minha
 * conta do Asaas por enquanto pra tudo", 18/12/2026). Assinatura mensal só no cartão, sem Pix, com
 * 7 dias grátis e o cartão cadastrado antes ("7 dias grátis, mas precisa passar o cartão antes",
 * 17/12/2026). O cartão, o nome e o CPF são digitados só na página do Asaas (Checkout). Sem SDK.
 *
 * Ambiente (Coolify):
 *   BILLING_PROVIDER_BR   asaas (liga a cobrança da versão BR)
 *   ASAAS_API_KEY         chave da conta ($aact_prod_... na produção; outra chave vai para o sandbox)
 *   ASAAS_WEBHOOK_TOKEN   o mesmo token do roteador de avisos (cabeçalho asaas-access-token)
 *   ASAAS_API_URL         opcional: Asaas de mentira nos testes
 *   BILLING_TRIAL_DAYS    opcional: dias de teste grátis com cartão (padrão 7; 0 = cobra na hora)
 *
 * Avisos: a conta tem um limite de 10 webhooks, então os avisos chegam pelo roteador dos SaaS
 * (asaas-roteador.lab2appz.workers.dev), que repassa a https://smartdayz.com/api/billing/webhook/asaas
 * o que tem o prefixo "smartdayz:" e também o que vem sem referência. A conta tem outros apps:
 * aviso com o prefixo de outro app, ou que não casa com nada daqui, responde 200 sem mexer em nada.
 *
 * Como o Asaas liga as coisas (sandbox, 18/12/2026, sessão do DashToken):
 * - o Checkout vai sem `customer` (com ele o Asaas pede o endereço completo e dá 400);
 * - o `externalReference` do Checkout não passa para a assinatura nem para as cobranças: elas chegam
 *   com `checkoutSession` (o id do Checkout). O app guarda Checkout → conta ao criar e, quando a
 *   assinatura aparece, grava "smartdayz:<conta>" nela e nas cobranças pendentes (PUT), para o
 *   roteador e os avisos seguintes acharem a conta sozinhos;
 * - o dia da 1ª cobrança é o `dueDate` da cobrança gerada, não o `nextDueDate` da assinatura (que já
 *   aponta para o mês seguinte);
 * - DELETE na assinatura apaga as cobranças pendentes: cancelar no teste não cobra nada.
 */

export const PREFIXO = "smartdayz:";
const PRODUCAO = "https://api.asaas.com/v3";
const SANDBOX = "https://api-sandbox.asaas.com/v3";
const ESPERA_MS = 15_000;
const DIA_MS = 86_400_000;
const PAGOS = new Set(["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"]);

/** Onde o app guarda o que o Asaas não devolve sozinho (no banco, em billing_event; nos testes, em memória). */
export type VinculosAsaas = {
  guardarCheckout(checkoutId: string, dados: { userId: string; diasDeTeste: number; primeiroVencimento: string }): Promise<void>;
  acharCheckout(checkoutId: string): Promise<{ userId: string; diasDeTeste: number; primeiroVencimento: string } | null>;
  guardarAssinatura(assinaturaId: string, userId: string): Promise<void>;
  acharAssinatura(assinaturaId: string): Promise<string | null>;
};

export class AsaasErro extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.status = status;
  }
}

function chave(): string {
  return process.env.ASAAS_API_KEY?.trim() ?? "";
}

function token(): string {
  return process.env.ASAAS_WEBHOOK_TOKEN?.trim() ?? "";
}

export function baseDaApi(): string {
  const direto = process.env.ASAAS_API_URL?.trim();
  if (direto) return direto.replace(/\/$/, "");
  return chave().startsWith("$aact_prod_") ? PRODUCAO : SANDBOX;
}

async function asaas<T>(caminho: string, opcoes: { metodo?: "GET" | "POST" | "PUT" | "DELETE"; corpo?: unknown } = {}): Promise<T> {
  const metodo = opcoes.metodo ?? "GET";
  let res: Response;
  try {
    res = await fetch(`${baseDaApi()}${caminho}`, {
      method: metodo,
      headers: { access_token: chave(), "content-type": "application/json", "user-agent": "SmartDayZ/1.0" },
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
  } catch (e) {
    throw new AsaasErro(`Asaas não respondeu em ${metodo} ${caminho}: ${e instanceof Error ? e.message : String(e)}`, 0);
  }
  const json = (await res.json().catch(() => ({}))) as T & { errors?: { code?: string; description?: string }[] };
  if (!res.ok) {
    const motivo = json.errors?.map((e) => e.description ?? e.code).filter(Boolean).join("; ");
    // A chave nunca vai para a mensagem: só o caminho e o que o Asaas respondeu.
    throw new AsaasErro(`Asaas respondeu ${res.status} em ${metodo} ${caminho}${motivo ? `: ${motivo}` : ""}`, res.status);
  }
  return json;
}

/** "AAAA-MM-DD" do dia em Brasília, o formato das datas do Asaas. */
export function diaEmBrasilia(data: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(data);
}

/**
 * Fim do dia (23:59:59 em Brasília, UTC-3) de uma data "AAAA-MM-DD" do Asaas, `meses` depois. No mês
 * mais curto fica no último dia dele (31/01 + 1 mês = 28/02), como o vencimento do Asaas.
 */
export function fimDoDia(dia: string, meses = 0): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia ?? "");
  if (!m) return null;
  const mes = Number(m[2]) - 1 + meses;
  const ultimoDia = new Date(Date.UTC(Number(m[1]), mes + 1, 0)).getUTCDate();
  const d = new Date(Date.UTC(Number(m[1]), mes, Math.min(Number(m[3]), ultimoDia), 23 + 3, 59, 59));
  return Number.isFinite(d.getTime()) ? d : null;
}

function ehNosso(ref: string | null | undefined): boolean {
  return typeof ref === "string" && ref.startsWith(PREFIXO);
}

/** Referência com o prefixo de outro app da mesma conta ("printsaas:...", "vigia-precos:..."). */
function ehDeOutroApp(ref: string | null | undefined): boolean {
  return typeof ref === "string" && ref.length > 0 && !ehNosso(ref);
}

function contaDaReferencia(ref: string | null | undefined): string | null {
  return ehNosso(ref) ? (ref as string).slice(PREFIXO.length) || null : null;
}

type Pagamento = {
  id: string;
  status?: string;
  value?: number;
  dueDate?: string;
  invoiceUrl?: string | null;
  subscription?: string | null;
  externalReference?: string | null;
  checkoutSession?: string | null;
  dateCreated?: string;
};

type Assinatura = {
  id: string;
  status?: string;
  value?: number;
  externalReference?: string | null;
  checkoutSession?: string | null;
};

type Aviso = {
  id?: string;
  event?: string;
  payment?: Pagamento | null;
  subscription?: Assinatura | null;
  checkout?: { id?: string; externalReference?: string | null } | null;
};

async function cobrancasDaAssinatura(assinaturaId: string): Promise<Pagamento[]> {
  const r = await asaas<{ data?: Pagamento[] }>(`/subscriptions/${encodeURIComponent(assinaturaId)}/payments?limit=20`);
  return r.data ?? [];
}

function centavos(valor: number | undefined): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? Math.round(valor * 100) : null;
}

/**
 * A assinatura apareceu (aviso dela ou da 1ª cobrança): liga a assinatura à conta, grava a referência
 * do app no Asaas e, com teste, começa o teste até o dia da 1ª cobrança.
 */
async function assinaturaNova(
  vinculos: VinculosAsaas,
  eventoId: string,
  assinaturaId: string,
  checkoutId: string,
  pagamento?: Pagamento,
): Promise<EventoDeCobranca[]> {
  const checkout = await vinculos.acharCheckout(checkoutId);
  if (!checkout) return []; // Checkout de outro app da conta
  await vinculos.guardarAssinatura(assinaturaId, checkout.userId);

  let cobrancas: Pagamento[] = [];
  try {
    cobrancas = await cobrancasDaAssinatura(assinaturaId);
  } catch (e) {
    // sem a lista vale o vencimento pedido no Checkout (o Asaas guarda o mesmo dia)
    console.error("[billing:asaas] cobranças da assinatura", e instanceof Error ? e.message : e);
  }
  const vencimentos = [...cobrancas.map((p) => p.dueDate), pagamento?.dueDate].filter((d): d is string => Boolean(d)).sort();
  const primeira = vencimentos[0] ?? checkout.primeiroVencimento;

  // Referência do app na assinatura e nas cobranças pendentes: os avisos seguintes já chegam com ela.
  const ref = `${PREFIXO}${checkout.userId}`;
  try {
    await asaas(`/subscriptions/${encodeURIComponent(assinaturaId)}`, {
      metodo: "PUT",
      corpo: { externalReference: ref, updatePendingPayments: true },
    });
    const pendentes = new Set(cobrancas.filter((p) => p.status === "PENDING" && p.externalReference !== ref).map((p) => p.id));
    if (pagamento && (!pagamento.status || pagamento.status === "PENDING") && pagamento.externalReference !== ref) pendentes.add(pagamento.id);
    for (const id of pendentes) {
      await asaas(`/payments/${encodeURIComponent(id)}`, { metodo: "PUT", corpo: { externalReference: ref } });
    }
  } catch (e) {
    // sem a referência os avisos ainda acham a conta pelo id da assinatura
    console.error("[billing:asaas] referência na assinatura", e instanceof Error ? e.message : e);
  }

  if (checkout.diasDeTeste <= 0) return []; // sem teste: o Pro libera quando a 1ª cobrança for paga
  const fim = fimDoDia(primeira);
  if (!fim) return [];
  return [
    {
      tipo: "pago",
      eventoId,
      userId: checkout.userId,
      // Um id por assinatura: o aviso da assinatura e o da 1ª cobrança começam o mesmo teste uma vez só.
      pagamentoId: `teste:${assinaturaId}`,
      assinaturaId,
      fimDoPeriodo: fim,
      valorCentavos: 0,
      moeda: "BRL",
      teste: true,
    },
  ];
}

/** Conta do aviso: pela referência do app, pela assinatura já ligada ou pelo Checkout. */
async function contaDoPagamento(vinculos: VinculosAsaas, p: Pagamento): Promise<string | null> {
  const daRef = contaDaReferencia(p.externalReference);
  if (daRef) return daRef;
  if (p.subscription) {
    const daAssinatura = await vinculos.acharAssinatura(p.subscription);
    if (daAssinatura) return daAssinatura;
  }
  if (p.checkoutSession) return (await vinculos.acharCheckout(p.checkoutSession))?.userId ?? null;
  return null;
}

/** Traduz um aviso do Asaas (já com o token conferido) para eventos do núcleo. */
export async function traduzir(vinculos: VinculosAsaas, aviso: Aviso): Promise<EventoDeCobranca[]> {
  const evento = aviso.event ?? "";
  const ref = aviso.payment?.externalReference ?? aviso.subscription?.externalReference ?? aviso.checkout?.externalReference;
  if (ehDeOutroApp(ref)) return [];
  const eventoId = aviso.id || `${evento}:${aviso.payment?.id ?? aviso.subscription?.id ?? aviso.checkout?.id ?? ""}`;

  const sub = aviso.subscription;
  if (sub?.id) {
    if (evento === "SUBSCRIPTION_CREATED") {
      // Sempre refaz (é idempotente): se o aviso voltar porque o banco falhou no meio, o teste ainda
      // começa. Quem não deixa começar duas vezes é o núcleo (mesmo pagamentoId "teste:<assinatura>").
      if (!sub.checkoutSession) return [];
      return assinaturaNova(vinculos, eventoId, sub.id, sub.checkoutSession);
    }
    if (evento === "SUBSCRIPTION_DELETED" || evento === "SUBSCRIPTION_INACTIVATED") {
      const userId = contaDaReferencia(sub.externalReference) ?? (await vinculos.acharAssinatura(sub.id));
      return userId ? [{ tipo: "assinatura_encerrada", eventoId, userId, assinaturaId: sub.id }] : [];
    }
    return [];
  }

  const p = aviso.payment;
  if (!p?.id) return []; // aviso do Checkout: quem começa o teste é o aviso da assinatura ou da 1ª cobrança

  // 1ª cobrança (ou cobrança antes do aviso da assinatura): registra a assinatura por ela.
  if (p.subscription && p.checkoutSession && (evento === "PAYMENT_CREATED" || !(await vinculos.acharAssinatura(p.subscription)))) {
    const inicio = await assinaturaNova(vinculos, `${eventoId}:assinatura`, p.subscription, p.checkoutSession, p);
    if (evento === "PAYMENT_CREATED") return inicio;
    return [...inicio, ...(await traduzirPagamento(vinculos, evento, eventoId, p))];
  }
  return traduzirPagamento(vinculos, evento, eventoId, p);
}

async function traduzirPagamento(vinculos: VinculosAsaas, evento: string, eventoId: string, p: Pagamento): Promise<EventoDeCobranca[]> {
  const pago = evento === "PAYMENT_CONFIRMED" || evento === "PAYMENT_RECEIVED";
  const recusado =
    evento === "PAYMENT_OVERDUE" ||
    evento === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED" ||
    evento === "PAYMENT_REPROVED_BY_RISK_ANALYSIS";
  const estornado = evento === "PAYMENT_REFUNDED" || evento === "PAYMENT_CHARGEBACK_REQUESTED";
  if (!pago && !recusado && !estornado) return [];
  const userId = await contaDoPagamento(vinculos, p);
  if (!userId) return [];

  if (pago) {
    // O aviso pode ser falso ou velho: o Asaas confirma a cobrança antes de liberar.
    const atual = await asaas<Pagamento>(`/payments/${encodeURIComponent(p.id)}`);
    if (!PAGOS.has(atual.status ?? "")) return [];
    const venc = atual.dueDate ?? p.dueDate ?? diaEmBrasilia(new Date());
    return [
      {
        tipo: "pago",
        eventoId,
        userId,
        pagamentoId: p.id,
        assinaturaId: atual.subscription ?? p.subscription ?? null,
        // Pago o mês que vence no dia da cobrança: vale até o mesmo dia do mês seguinte.
        fimDoPeriodo: fimDoDia(venc, 1),
        valorCentavos: centavos(atual.value ?? p.value),
        moeda: "BRL",
      },
    ];
  }
  if (recusado) {
    // Recusa velha de uma cobrança que já foi paga (o cartão passou na segunda tentativa): nada a fazer.
    const atual = await asaas<Pagamento>(`/payments/${encodeURIComponent(p.id)}`).catch(() => null);
    if (atual && PAGOS.has(atual.status ?? "")) return [];
    return [{ tipo: "recusado", eventoId, userId, pagamentoId: p.id, assinaturaId: p.subscription ?? null }];
  }
  return [{ tipo: "estornado", eventoId, userId, pagamentoId: p.id }];
}

function tokenConfere(recebido: string | null): boolean {
  const esperado = token();
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** `precoCentavos`: o preço do Pro em real (src/lib/billing/preco-br.ts, o mesmo que o site mostra). */
export function criarProvedorAsaas(vinculos: VinculosAsaas, precoCentavos: number): ProvedorDeCobranca {
  return {
    id: "asaas",
    moeda: "BRL",
    configurado: () => Boolean(chave()) && Boolean(token()),
    lembrarFimDoTesteNoApp: true,

    async linkDeAssinatura({ userId, base, diasDeTeste }) {
      const dias = Math.max(0, Math.floor(diasDeTeste));
      // Com teste, a 1ª cobrança vence no 8º dia (hoje + 7) e o Asaas cobra o cartão nesse dia.
      const primeiroVencimento = diaEmBrasilia(new Date(Date.now() + dias * DIA_MS));
      const voltar = `${base}/br/app?pro=`;
      const valor = precoCentavos / 100;
      const r = await asaas<{ id: string; link?: string }>("/checkouts", {
        metodo: "POST",
        corpo: {
          billingTypes: ["CREDIT_CARD"],
          chargeTypes: ["RECURRENT"],
          minutesToExpire: 60,
          externalReference: `${PREFIXO}${userId}`,
          callback: {
            successUrl: `${voltar}${dias > 0 ? "teste" : "ok"}`,
            cancelUrl: `${voltar}cancelado`,
            expiredUrl: `${voltar}cancelado`,
          },
          items: [
            {
              name: "SmartDayZ Pro",
              description:
                dias > 0
                  ? `${dias} dias grátis. Hoje não cobramos nada; depois, R$ ${valor.toFixed(2).replace(".", ",")} por mês no cartão.`
                  : "Plano Pro mensal do SmartDayZ, no cartão.",
              quantity: 1,
              value: valor,
            },
          ],
          subscription: { cycle: "MONTHLY", nextDueDate: primeiroVencimento },
        },
      });
      if (!r.id || !r.link) throw new AsaasErro("o Asaas criou o Checkout sem link", 502);
      await vinculos.guardarCheckout(r.id, { userId, diasDeTeste: dias, primeiroVencimento });
      return r.link;
    },

    async preco(): Promise<PrecoDoPro> {
      return { centavos: precoCentavos, moeda: "BRL", intervalo: "month" };
    },

    async cancelarRenovacao(assinaturaId) {
      try {
        await asaas(`/subscriptions/${encodeURIComponent(assinaturaId)}`, { metodo: "DELETE" });
      } catch (e) {
        if (e instanceof AsaasErro && e.status === 404) return; // já não existe: nada a cobrar
        throw e;
      }
    },

    // O Asaas não tem portal do cliente: com a cobrança recusada, a fatura dela abre para pagar com
    // outro cartão, que passa a ser o da assinatura.
    async linkDeTrocaDoCartao({ assinaturaId }) {
      const cobrancas = await cobrancasDaAssinatura(assinaturaId);
      const aberta = cobrancas
        .filter((p) => (p.status === "OVERDUE" || p.status === "PENDING") && p.invoiceUrl)
        .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))[0];
      return aberta?.invoiceUrl ?? null;
    },

    async lerAviso(req) {
      if (!tokenConfere(req.headers.get("asaas-access-token"))) return { ok: false, status: 401, motivo: "token inválido" };
      let aviso: Aviso;
      try {
        aviso = (await req.json()) as Aviso;
      } catch {
        return { ok: false, status: 400, motivo: "corpo inválido" };
      }
      try {
        return { ok: true, eventos: await traduzir(vinculos, aviso) };
      } catch (e) {
        // 500: o roteador tenta de novo mais tarde (Asaas fora do ar na conferência, banco caiu...).
        console.error("[billing:asaas] aviso", e instanceof Error ? e.message : e);
        return { ok: false, status: 500, motivo: "falha ao ler o aviso" };
      }
    },
  };
}
