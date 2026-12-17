import { and, desc, eq, inArray } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { activatePaid, getEntitlement, markCanceled } from "@/factory/billing";
import { analytics } from "@/factory/analytics";
import { db, schema } from "@/lib/db";
import { enviarCompraMeta } from "@/lib/meta-capi";
import { enviarEmail } from "@/lib/email";
import { emailProLiberado } from "@/lib/mensagens";
import {
  asaasConfigurado,
  cancelarAssinaturaNoAsaas,
  consultarAssinatura,
  consultarPagamento,
  criarCheckoutNoCartao,
  criarCobrancaPix,
  diaEmBrasilia,
  garantirCliente,
  pixDaCobranca,
  soDigitos,
} from "./api";

import {
  DIAS_DE_PRO,
  PRO_VALOR_CENTAVOS,
  RENOVACAO_ENCERRADA,
  decidirAviso,
  fimDaFolga,
  refDoUsuario,
  type Acao,
  type EventoAsaas,
} from "./decidir";

const DIA_MS = 86_400_000;

// ---------------------------------------------------------- efeitos no banco

function dataMaxima(a: Date | null | undefined, b: Date): Date {
  if (!a) return b;
  return a.getTime() > b.getTime() ? a : b;
}

export async function aplicarAcoes(acoes: Acao[]): Promise<void> {
  const d = db();
  for (const acao of acoes) {
    if (acao.tipo === "ignorar") continue;
    if (acao.tipo === "liberar") {
      const atual = await getEntitlement(acao.userId);
      const periodEnd = dataMaxima(atual?.currentPeriodEnd, new Date(Date.now() + DIAS_DE_PRO * DIA_MS));
      await activatePaid({
        userId: acao.userId,
        plan: "pro",
        quackEventId: `asaas:${acao.eventoId}`,
        quackOrderId: acao.pagamentoId,
        totalCents: PRO_VALOR_CENTAVOS,
        periodEnd,
      });
      // A cobrança paga fica marcada: o recebimento dela depois não libera de novo.
      if (acao.pagamentoId) {
        await gravarEvento(acao.userId, `asaas:pago:${acao.pagamentoId}`, "PAGO", { paymentId: acao.pagamentoId });
      }
      if (acao.venda) {
        const usuario = await d.query.user.findFirst({ where: eq(schema.user.id, acao.userId) });
        if (usuario?.email) {
          await enviarCompraMeta({ email: usuario.email, totalCents: PRO_VALOR_CENTAVOS, plano: "pro" }).catch(
            () => undefined,
          );
        }
        if (usuario?.email) {
          const base = (process.env.BETTER_AUTH_URL ?? "https://smartdayz.com").replace(/\/$/, "");
          void enviarEmail({
            para: usuario.email,
            ...emailProLiberado({ nome: usuario.name, app: `${base}/app` }),
          }).catch((e) => console.error("[asaas] e-mail de Pro liberado", e instanceof Error ? e.message : e));
        }
        void analytics.purchase(acao.userId, {
          orderId: acao.pagamentoId,
          totalCents: PRO_VALOR_CENTAVOS,
          eventType: "asaas",
        });
      }
    } else if (acao.tipo === "atrasar") {
      // A mesma recusa pode chegar de novo, ou depois que a cobrança já foi paga: a folga vale uma vez.
      if (await eventoJaRecebido(`asaas:pago:${acao.pagamentoId}`)) continue;
      if (await eventoJaRecebido(`asaas:atraso:${acao.pagamentoId}`)) continue;
      const atual = await getEntitlement(acao.userId);
      if (atual?.status === "active") {
        await d
          .update(schema.entitlement)
          .set({ currentPeriodEnd: fimDaFolga(atual.currentPeriodEnd, new Date()), updatedAt: new Date() })
          .where(eq(schema.entitlement.userId, acao.userId));
      }
      await gravarEvento(acao.userId, `asaas:atraso:${acao.pagamentoId}`, "PAYMENT_OVERDUE", {
        paymentId: acao.pagamentoId,
      });
    } else if (acao.tipo === "cortar") {
      await markCanceled(acao.userId);
    } else if (acao.tipo === "cortar_se_vencido") {
      const atual = await getEntitlement(acao.userId);
      if (!atual?.currentPeriodEnd || atual.currentPeriodEnd.getTime() <= Date.now()) {
        await markCanceled(acao.userId);
      }
    } else if (acao.tipo === "guardar_assinatura") {
      await gravarEvento(acao.userId, `asaas:sub:${acao.eventoId}`, "ASSINATURA", {
        subscriptionId: acao.assinaturaId,
        paymentId: acao.pagamentoId,
      });
    }
  }
}

/** Guarda um evento do Asaas no rastro (billing_event), sem contar de novo se já existe. */
async function gravarEvento(userId: string, id: string, tipo: string, payload: Record<string, unknown>) {
  await db()
    .insert(schema.billingEvent)
    .values({ id, userId, type: tipo, payload })
    .onConflictDoNothing();
}

async function eventoJaRecebido(id: string): Promise<boolean> {
  const achou = await db().query.billingEvent.findFirst({ where: eq(schema.billingEvent.id, id) });
  return Boolean(achou);
}

/** Processa um aviso já com a assinatura do token conferida. Devolve o que foi feito. */
export async function receberAviso(evento: EventoAsaas): Promise<{ resultado: string; motivo?: string }> {
  const eventoId = evento.id ?? `${evento.event}:${evento.payment?.id ?? evento.subscription?.id ?? "?"}`;
  if (await eventoJaRecebido(`asaas:${eventoId}`)) return { resultado: "repetido" };
  const acoes = await decidirAviso(evento, {
    pagamentoJaLiberou: (id) => eventoJaRecebido(`asaas:pago:${id}`),
    refDaAssinatura: async (id) => {
      try {
        const sub = await consultarAssinatura(id);
        return sub.externalReference ?? null;
      } catch {
        return null;
      }
    },
  });
  await aplicarAcoes(acoes);
  const ignorado = acoes.find((a) => a.tipo === "ignorar");
  // O aviso fica no rastro, para não processar de novo se o Asaas reenviar.
  const marca = acoes.find((a) => a.tipo === "liberar" || a.tipo === "cortar" || a.tipo === "cortar_se_vencido");
  if (marca && "userId" in marca) {
    await gravarEvento(marca.userId, `asaas:${eventoId}`, evento.event ?? "ASAAS", {
      paymentId: evento.payment?.id,
      subscriptionId: evento.subscription?.id ?? evento.payment?.subscription ?? undefined,
    });
  }
  if (ignorado && ignorado.tipo === "ignorar") return { resultado: "ignorado", motivo: ignorado.motivo };
  return { resultado: "processado" };
}

// ------------------------------------------------------------- o que a pessoa faz

export async function criarPixDoPro(args: {
  userId: string;
  nome: string;
  email: string;
  cpf: string;
}): Promise<{ id: string; imagem: string | null; codigo: string | null; expira: string | null }> {
  const cpf = soDigitos(args.cpf);
  if (cpf.length !== 11) throw new Error("CPF com 11 números");
  const referencia = refDoUsuario(args.userId);
  const clienteId = await garantirCliente({ nome: args.nome, cpf, email: args.email, referencia });
  const cobranca = await criarCobrancaPix({
    clienteId,
    valorCentavos: PRO_VALOR_CENTAVOS,
    descricao: "SmartDayZ Pro (1 mês)",
    referencia,
    vencimento: new Date(),
  });
  const qr = await pixDaCobranca(cobranca.id);
  return {
    id: cobranca.id,
    imagem: qr.encodedImage ?? null,
    codigo: qr.payload ?? null,
    expira: qr.expirationDate ?? null,
  };
}

export function criarLinkDoCartao(args: { userId: string; base: string }): Promise<{ url: string }> {
  const agora = new Date();
  return criarCheckoutNoCartao({
    referencia: refDoUsuario(args.userId),
    nomeDoItem: "SmartDayZ Pro",
    descricao: "Assinatura mensal do SmartDayZ Pro. Cancele quando quiser, na sua conta.",
    valorCentavos: PRO_VALOR_CENTAVOS,
    voltar: {
      pago: `${args.base}/app?pro=ok`,
      desistiu: `${args.base}/app`,
      expirou: `${args.base}/app`,
    },
    agora,
  }).then((c) => {
    if (!c.link) throw new Error("Asaas não devolveu o link da página de pagamento");
    return { url: c.link };
  });
}

async function renovacaoNoCartao(userId: string): Promise<string | null> {
  const linhas = await db()
    .select()
    .from(schema.billingEvent)
    .where(eq(schema.billingEvent.userId, userId))
    .orderBy(desc(schema.billingEvent.createdAt));
  // A linha mais nova de assinatura decide: se a renovação já foi encerrada, não há o que cancelar.
  for (const linha of linhas) {
    if (RENOVACAO_ENCERRADA.has(linha.type)) return null;
    const payload = (linha.payload ?? {}) as { subscriptionId?: string };
    if (linha.type === "ASSINATURA" && payload.subscriptionId) return payload.subscriptionId;
  }
  return null;
}

/** Cobrança recusada que ainda não foi paga (a última entre pagamentos e recusas), ou null. */
async function pagamentoRecusado(userId: string): Promise<string | null> {
  const [ultimo] = await db()
    .select()
    .from(schema.billingEvent)
    .where(and(eq(schema.billingEvent.userId, userId), inArray(schema.billingEvent.type, ["PAGO", "PAYMENT_OVERDUE"])))
    .orderBy(desc(schema.billingEvent.createdAt))
    .limit(1);
  if (!ultimo || ultimo.type !== "PAYMENT_OVERDUE") return null;
  const paymentId = (ultimo.payload as { paymentId?: string } | null)?.paymentId;
  return paymentId ?? null;
}

/** Página do Asaas onde a pessoa paga a cobrança recusada com outro cartão. */
async function faturaDaCobranca(pagamentoId: string): Promise<string | null> {
  try {
    return (await consultarPagamento(pagamentoId)).invoiceUrl ?? null;
  } catch (error) {
    console.error("[asaas] fatura da cobrança recusada", error instanceof Error ? error.message : error);
    return null;
  }
}

/** Estado do Pro para a tela da conta. */
export async function estadoDoPro(userId: string): Promise<{
  ativo: boolean;
  ateQuando: string | null;
  renovaNoCartao: boolean;
  recusado: boolean;
  trocarCartaoUrl: string | null;
}> {
  const atual = await getEntitlement(userId);
  const assinatura = await renovacaoNoCartao(userId);
  const recusadoEm = await pagamentoRecusado(userId);
  return {
    ativo: Boolean(atual && atual.status === "active" && (atual.currentPeriodEnd?.getTime() ?? 0) > Date.now()),
    ateQuando: atual?.currentPeriodEnd ? diaEmBrasilia(atual.currentPeriodEnd) : null,
    renovaNoCartao: Boolean(assinatura),
    recusado: Boolean(recusadoEm),
    trocarCartaoUrl: recusadoEm ? await faturaDaCobranca(recusadoEm) : null,
  };
}

export async function cancelarRenovacao(
  userId: string,
): Promise<{ ok: boolean; mensagem: string; semRenovacao?: boolean }> {
  const assinaturaId = await renovacaoNoCartao(userId);
  if (!assinaturaId) {
    return {
      ok: false,
      semRenovacao: true,
      mensagem: "Seu Pro não renova sozinho por aqui (foi pago por Pix). Ele vale até o fim do mês pago.",
    };
  }
  if (!asaasConfigurado()) {
    return { ok: false, mensagem: "O pagamento ainda está sendo configurado. Tente de novo mais tarde." };
  }
  const erro = await cancelarAssinaturaNoAsaas(assinaturaId);
  if (erro) {
    console.error("[asaas] cancelamento da renovação", erro);
    return { ok: false, mensagem: "O Asaas não confirmou o cancelamento agora. Tente de novo em alguns minutos." };
  }
  await gravarEvento(userId, `asaas:cancel:${userId}:${randomUUID()}`, "CANCELADO_PELO_CLIENTE", {
    subscriptionId: assinaturaId,
  });
  const atual = await getEntitlement(userId);
  const ate = atual?.currentPeriodEnd ? diaEmBrasilia(atual.currentPeriodEnd) : null;
  return {
    ok: true,
    mensagem: ate
      ? `Renovação cancelada. O Pro segue até ${ate}; depois a agenda volta para o plano grátis.`
      : "Renovação cancelada. A agenda volta para o plano grátis quando o mês pago acabar.",
  };
}

