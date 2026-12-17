import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { activatePaid, getEntitlement, markCanceled } from "@/factory/billing";
import { analytics } from "@/factory/analytics";
import { db, schema } from "@/lib/db";
import { enviarEmail } from "@/lib/email";
import { emailProLiberado } from "@/lib/mensagens";
import { enviarCompraMeta } from "@/lib/meta-capi";
import { decidir, type Acao, type EventoDeCobranca } from "./nucleo";
import { provedorAtivo } from "./ativo";
import type { ProvedorDeCobranca } from "./provedor";

/*
 * Efeitos da cobrança no banco, para qualquer provedor. O rastro fica em billing_event com
 * ids prefixados pelo provedor:
 *   <prov>:<eventoId>          aviso já processado (o provedor reenvia)
 *   <prov>:pago:<pagamentoId>  cobrança que já liberou o Pro          (type PAGO)
 *   <prov>:folga:<pagamentoId> recusa que já deu a folga              (type RECUSADO)
 *   <prov>:sub:<eventoId>      assinatura com renovação automática    (type ASSINATURA)
 *   <prov>:fim:<eventoId>      renovação encerrada                    (type RENOVACAO_ENCERRADA)
 */

const ENCERROU = new Set(["RENOVACAO_ENCERRADA", "CANCELADO_PELO_CLIENTE"]);

function base(): string {
  return (process.env.BETTER_AUTH_URL ?? "https://smartdayz.com").replace(/\/$/, "");
}

async function marcar(userId: string, id: string, tipo: string, payload: Record<string, unknown> = {}) {
  await db().insert(schema.billingEvent).values({ id, userId, type: tipo, payload }).onConflictDoNothing();
}

async function existe(id: string): Promise<boolean> {
  return Boolean(await db().query.billingEvent.findFirst({ where: eq(schema.billingEvent.id, id) }));
}

async function aplicar(prov: string, eventoId: string, acao: Acao): Promise<void> {
  if (acao.tipo === "ignorar") return;
  if (acao.tipo === "liberar") {
    await activatePaid({
      userId: acao.userId,
      plan: "pro",
      quackEventId: `${prov}:${eventoId}`,
      quackOrderId: acao.pagamentoId,
      totalCents: acao.valorCentavos ?? undefined,
      periodEnd: acao.ate,
    });
    await marcar(acao.userId, `${prov}:pago:${acao.pagamentoId}`, "PAGO", { pagamentoId: acao.pagamentoId });
    if (acao.assinaturaId) {
      await marcar(acao.userId, `${prov}:sub:${eventoId}`, "ASSINATURA", { assinaturaId: acao.assinaturaId });
    }
    if (acao.venda) await avisarVenda(prov, acao);
  } else if (acao.tipo === "folga") {
    // Só estica o fim do acesso: o status segue ativo e cai sozinho quando a folga passar.
    await activatePaid({ userId: acao.userId, plan: "pro", quackEventId: `${prov}:${eventoId}`, periodEnd: acao.ate });
    await marcar(acao.userId, `${prov}:folga:${acao.pagamentoId}`, "RECUSADO", { pagamentoId: acao.pagamentoId });
  } else if (acao.tipo === "cortar") {
    await markCanceled(acao.userId);
  } else if (acao.tipo === "renovacao_encerrada") {
    await marcar(acao.userId, `${prov}:fim:${eventoId}`, "RENOVACAO_ENCERRADA", { assinaturaId: acao.assinaturaId });
  }
}

async function avisarVenda(prov: string, acao: Extract<Acao, { tipo: "liberar" }>) {
  const usuario = await db().query.user.findFirst({ where: eq(schema.user.id, acao.userId) });
  if (usuario?.email) {
    await enviarCompraMeta({
      email: usuario.email,
      totalCents: acao.valorCentavos ?? undefined,
      moeda: acao.moeda ?? "USD",
      plano: "pro",
    }).catch(() => undefined);
    void enviarEmail({ para: usuario.email, ...emailProLiberado({ nome: usuario.name, app: `${base()}/app` }) }).catch(
      (e) => console.error(`[billing:${prov}] e-mail de Pro liberado`, e instanceof Error ? e.message : e),
    );
  }
  void analytics.purchase(acao.userId, {
    orderId: acao.pagamentoId,
    totalCents: acao.valorCentavos ?? undefined,
    eventType: prov,
  });
}

/** Processa os eventos de um aviso já conferido pelo provedor. */
export async function receberEventos(prov: string, eventos: EventoDeCobranca[]): Promise<string[]> {
  const resultados: string[] = [];
  for (const evento of eventos) {
    const marca = `${prov}:${evento.eventoId}`;
    if (await existe(marca)) {
      resultados.push("repetido");
      continue;
    }
    const atual = await getEntitlement(evento.userId);
    const pagamentoId = "pagamentoId" in evento ? evento.pagamentoId : null;
    const acoes = decidir(evento, {
      agora: new Date(),
      fimAtual: atual?.currentPeriodEnd ?? null,
      pagamentoJaLiberou: pagamentoId ? await existe(`${prov}:pago:${pagamentoId}`) : false,
      folgaJaDada: pagamentoId ? await existe(`${prov}:folga:${pagamentoId}`) : false,
    });
    for (const acao of acoes) await aplicar(prov, evento.eventoId, acao);
    // Tipo próprio (AVISO_...), para não se confundir com as marcas PAGO/RECUSADO que o estado lê.
    await marcar(evento.userId, marca, `AVISO_${evento.tipo.toUpperCase()}`, { pagamentoId });
    const ignorado = acoes.find((a) => a.tipo === "ignorar");
    resultados.push(ignorado && ignorado.tipo === "ignorar" ? `ignorado: ${ignorado.motivo}` : "processado");
  }
  return resultados;
}

/** Assinatura com renovação ligada (a mais nova do rastro), ou null. */
async function assinaturaQueRenova(userId: string, prov: string): Promise<string | null> {
  const linhas = await db()
    .select()
    .from(schema.billingEvent)
    .where(eq(schema.billingEvent.userId, userId))
    .orderBy(desc(schema.billingEvent.createdAt));
  for (const linha of linhas) {
    if (!linha.id.startsWith(`${prov}:`)) continue;
    if (ENCERROU.has(linha.type)) return null;
    const payload = (linha.payload ?? {}) as { assinaturaId?: string };
    if (linha.type === "ASSINATURA" && payload.assinaturaId) return payload.assinaturaId;
  }
  return null;
}

/** A última cobrança da assinatura foi recusada e ainda não foi paga. */
async function renovacaoRecusada(userId: string, prov: string): Promise<boolean> {
  const linhas = await db()
    .select()
    .from(schema.billingEvent)
    .where(eq(schema.billingEvent.userId, userId))
    .orderBy(desc(schema.billingEvent.createdAt));
  for (const linha of linhas) {
    if (!linha.id.startsWith(`${prov}:`)) continue;
    if (linha.type === "PAGO") return false;
    if (linha.type === "RECUSADO") return true;
  }
  return false;
}

export type EstadoDoPro = {
  /** Há um provedor de pagamento ligado (senão a agenda mostra "Payments are being set up"). */
  configurado: boolean;
  ativo: boolean;
  /** Fim do acesso pago, em ISO (a agenda formata em en-US). */
  ateQuando: string | null;
  renovaAutomatico: boolean;
  recusado: boolean;
  /** Dá para trocar o cartão pela página do provedor (POST /api/billing/card devolve o link). */
  podeTrocarCartao: boolean;
};

export async function estadoDoPro(userId: string, prov: ProvedorDeCobranca | null = provedorAtivo()): Promise<EstadoDoPro> {
  const atual = await getEntitlement(userId);
  const fim = atual?.currentPeriodEnd ?? null;
  const ativo = Boolean(atual && atual.status === "active" && atual.plan === "pro" && fim && fim.getTime() > Date.now());
  if (!prov) {
    return { configurado: false, ativo, ateQuando: fim?.toISOString() ?? null, renovaAutomatico: false, recusado: false, podeTrocarCartao: false };
  }
  const assinatura = await assinaturaQueRenova(userId, prov.id);
  const recusado = assinatura ? await renovacaoRecusada(userId, prov.id) : false;
  return {
    configurado: true,
    ativo,
    ateQuando: fim?.toISOString() ?? null,
    renovaAutomatico: Boolean(assinatura),
    recusado,
    podeTrocarCartao: Boolean(assinatura && prov.linkDeTrocaDoCartao),
  };
}

/** Página do provedor para trocar o cartão da assinatura (Customer Portal, na Stripe). */
export async function linkParaTrocarCartao(userId: string): Promise<
  { ok: true; url: string } | { ok: false; status: number; erro: string }
> {
  const prov = provedorAtivo();
  if (!prov) return { ok: false, status: 503, erro: PAGAMENTO_EM_CONFIGURACAO };
  const assinatura = await assinaturaQueRenova(userId, prov.id);
  if (!assinatura || !prov.linkDeTrocaDoCartao) {
    return { ok: false, status: 404, erro: "There's no active subscription to update." };
  }
  try {
    const url = await prov.linkDeTrocaDoCartao({ assinaturaId: assinatura, base: base() });
    if (url) return { ok: true, url };
  } catch (e) {
    console.error(`[billing:${prov.id}] link de troca do cartão`, e instanceof Error ? e.message : e);
  }
  return { ok: false, status: 502, erro: "We couldn't open the card page right now. Please try again in a few minutes." };
}

export const PAGAMENTO_EM_CONFIGURACAO = "Payments are being set up. Pro will be available soon.";

export async function linkParaAssinar(user: { id: string; email: string; name: string }): Promise<
  { ok: true; url: string } | { ok: false; status: number; erro: string }
> {
  const prov = provedorAtivo();
  if (!prov) return { ok: false, status: 503, erro: PAGAMENTO_EM_CONFIGURACAO };
  try {
    const url = await prov.linkDeAssinatura({ userId: user.id, email: user.email, nome: user.name, base: base() });
    return { ok: true, url };
  } catch (e) {
    console.error(`[billing:${prov.id}] link de assinatura`, e instanceof Error ? e.message : e);
    return { ok: false, status: 502, erro: "We couldn't open the payment page right now. Please try again in a few minutes." };
  }
}

export async function cancelarRenovacao(
  userId: string,
): Promise<{ ok: boolean; mensagem: string; semRenovacao?: boolean }> {
  const prov = provedorAtivo();
  if (!prov) return { ok: false, semRenovacao: true, mensagem: PAGAMENTO_EM_CONFIGURACAO };
  const assinaturaId = await assinaturaQueRenova(userId, prov.id);
  if (!assinaturaId) {
    return { ok: false, semRenovacao: true, mensagem: "Your Pro plan doesn't renew automatically, so there's nothing to cancel." };
  }
  try {
    await prov.cancelarRenovacao(assinaturaId);
  } catch (e) {
    console.error(`[billing:${prov.id}] cancelamento da renovação`, e instanceof Error ? e.message : e);
    return { ok: false, mensagem: "The payment provider didn't confirm the cancellation. Please try again in a few minutes." };
  }
  await marcar(userId, `${prov.id}:cancel:${userId}:${randomUUID()}`, "CANCELADO_PELO_CLIENTE", { assinaturaId });
  const atual = await getEntitlement(userId);
  const ate = atual?.currentPeriodEnd
    ? atual.currentPeriodEnd.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
    : null;
  return {
    ok: true,
    mensagem: ate
      ? `Renewal canceled. Pro stays on until ${ate}, then your planner goes back to the free plan.`
      : "Renewal canceled. Your planner goes back to the free plan when the paid period ends.",
  };
}
