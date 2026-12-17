import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { activatePaid, getEntitlement, markCanceled } from "@/factory/billing";
import { analytics, track } from "@/factory/analytics";
import { db, schema } from "@/lib/db";
import { enviarEmail } from "@/lib/email";
import { emailProLiberado, emailTesteAcabando, emailTesteComecou } from "@/lib/mensagens";
import { enviarCompraMeta } from "@/lib/meta-capi";
import { decidir, diasDeTesteDoAmbiente, diasDeTesteParaAssinar, type Acao, type EventoDeCobranca } from "./nucleo";
import { provedorAtivo } from "./ativo";
import { precoEmTexto, type ProvedorDeCobranca } from "./provedor";

/*
 * Efeitos da cobrança no banco, para qualquer provedor. O rastro fica em billing_event com
 * ids prefixados pelo provedor:
 *   <prov>:<eventoId>              aviso já processado (o provedor reenvia)
 *   <prov>:pago:<pagamentoId>      cobrança que já liberou o Pro          (type PAGO; começo do teste: TESTE)
 *   <prov>:folga:<pagamentoId>     recusa que já deu a folga              (type RECUSADO)
 *   <prov>:sub:<eventoId>          assinatura com renovação automática    (type ASSINATURA)
 *   <prov>:fim:<eventoId>          renovação encerrada                    (type RENOVACAO_ENCERRADA)
 *   <prov>:lembrete:<assinaturaId> e-mail de fim do teste já mandado      (type LEMBRETE_FIM_DO_TESTE)
 * PAGO e TESTE guardam a assinatura no payload: é por ela que se sabe se a cobrança é a venda.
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

/** Marcas da conta, da mais nova para a mais velha. */
async function marcasDaConta(userId: string) {
  return db()
    .select()
    .from(schema.billingEvent)
    .where(eq(schema.billingEvent.userId, userId))
    .orderBy(desc(schema.billingEvent.createdAt));
}

type Payload = { assinaturaId?: string | null; fim?: string | null };

/** O que a assinatura já teve: cobrança paga de verdade e começo de teste. */
async function historicoDaAssinatura(userId: string, prov: string, assinaturaId: string) {
  let pagou = false;
  let teveTeste = false;
  for (const linha of await marcasDaConta(userId)) {
    if (!linha.id.startsWith(`${prov}:pago:`)) continue;
    if (((linha.payload ?? {}) as Payload).assinaturaId !== assinaturaId) continue;
    if (linha.type === "PAGO") pagou = true;
    if (linha.type === "TESTE") teveTeste = true;
  }
  return { pagou, teveTeste };
}

/**
 * Cada pessoa tem um teste só: conta o teste com cartão (marca TESTE), o antigo teste sem cartão
 * do cadastro (trialEndsAt da fábrica) e qualquer assinatura que a conta já teve.
 */
async function historicoDeTeste(userId: string): Promise<{ jaTeveTeste: boolean; jaAssinou: boolean }> {
  const linhas = await marcasDaConta(userId);
  const ent = await getEntitlement(userId);
  return {
    jaTeveTeste: linhas.some((l) => l.type === "TESTE") || Boolean(ent?.trialEndsAt),
    // Já teve Pro pago por qualquer caminho (inclusive a Quack antiga): também assina sem teste.
    jaAssinou: linhas.some((l) => l.type === "ASSINATURA" || l.type === "PAGO") || Boolean(ent?.currentPeriodEnd),
  };
}

/**
 * Teste com cartão rodando agora: a marca de cobrança mais nova é o começo do teste e ele não acabou.
 * Uma cobrança depois dele, paga (PAGO) ou recusada (RECUSADO), encerra o teste mesmo antes da data
 * marcada: a Stripe pode encerrar o teste mais cedo, e aí a conta não pode seguir dizendo "free trial".
 */
async function fimDoTesteAtual(userId: string, prov: string): Promise<Date | null> {
  for (const linha of await marcasDaConta(userId)) {
    if (!linha.id.startsWith(`${prov}:pago:`) && !linha.id.startsWith(`${prov}:folga:`)) continue;
    if (linha.type === "PAGO" || linha.type === "RECUSADO") return null;
    if (linha.type === "TESTE") {
      const fim = new Date(((linha.payload ?? {}) as Payload).fim ?? "");
      return Number.isFinite(fim.getTime()) && fim.getTime() > Date.now() ? fim : null;
    }
  }
  return null;
}

/** Data por extenso em inglês, no fuso da Costa Leste (o público é dos EUA). */
function dataPorExtenso(d: Date, comDiaDaSemana = true): string {
  return d.toLocaleDateString("en-US", {
    ...(comDiaDaSemana ? { weekday: "long" as const } : {}),
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  });
}

async function precoAtual(): Promise<string | null> {
  const prov = provedorAtivo();
  return prov?.preco ? precoEmTexto(await prov.preco().catch(() => null)) : null;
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
    await marcar(acao.userId, `${prov}:pago:${acao.pagamentoId}`, acao.teste ? "TESTE" : "PAGO", {
      pagamentoId: acao.pagamentoId,
      assinaturaId: acao.assinaturaId,
      valorCentavos: acao.valorCentavos,
      ...(acao.teste ? { fim: acao.ate.toISOString() } : {}),
    });
    if (acao.assinaturaId) {
      await marcar(acao.userId, `${prov}:sub:${eventoId}`, "ASSINATURA", { assinaturaId: acao.assinaturaId });
    }
    if (acao.teste) {
      // O painel conta o começo do teste com o mesmo evento dos testes do cadastro (a venda vem
      // no 8º dia). Os dias vêm do teste com cartão, não do TRIAL_DAYS da fábrica (0 na venda).
      void track({
        name: "trial_started",
        userId: acao.userId,
        properties: {
          trialEndsAt: acao.ate.toISOString(),
          days: diasDeTesteDoAmbiente(process.env),
          cartao: true,
          provedor: prov,
        },
      });
      // Não segura a resposta do webhook: o preço pode precisar de uma consulta à Stripe.
      void avisarInicioDoTeste(prov, acao).catch((e) =>
        console.error(`[billing:${prov}] e-mail de começo do teste`, e instanceof Error ? e.message : e),
      );
    }
    if (acao.venda) await avisarVenda(prov, acao);
  } else if (acao.tipo === "avisar_fim_do_teste") {
    await avisarFimDoTeste(prov, acao);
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
    void enviarEmail({
      para: usuario.email,
      ...emailProLiberado({ nome: usuario.name, app: `${base()}/app`, depoisDoTeste: acao.depoisDoTeste }),
    }).catch((e) => console.error(`[billing:${prov}] e-mail de Pro liberado`, e instanceof Error ? e.message : e));
  }
  void analytics.purchase(acao.userId, {
    orderId: acao.pagamentoId,
    totalCents: acao.valorCentavos ?? undefined,
    eventType: prov,
  });
}

/** E-mail de começo do teste: até quando vai, quanto custa depois e como cancelar sem pagar. */
async function avisarInicioDoTeste(prov: string, acao: Extract<Acao, { tipo: "liberar" }>) {
  const usuario = await db().query.user.findFirst({ where: eq(schema.user.id, acao.userId) });
  if (!usuario?.email) return;
  const email = emailTesteComecou({
    nome: usuario.name,
    app: `${base()}/app`,
    fimDoTeste: dataPorExtenso(acao.ate),
    preco: await precoAtual(),
  });
  void enviarEmail({ para: usuario.email, ...email }).catch((e) =>
    console.error(`[billing:${prov}] e-mail de começo do teste`, e instanceof Error ? e.message : e),
  );
}

/** E-mail antes da primeira cobrança (o provedor avisa uns dias antes do fim do teste). */
async function avisarFimDoTeste(prov: string, acao: Extract<Acao, { tipo: "avisar_fim_do_teste" }>) {
  const marca = `${prov}:lembrete:${acao.assinaturaId}`;
  if (await existe(marca)) return;
  // Cancelou por aqui (ou já trocou de assinatura): não vai haver cobrança desta assinatura.
  if ((await assinaturaQueRenova(acao.userId, prov)) !== acao.assinaturaId) return;
  const usuario = await db().query.user.findFirst({ where: eq(schema.user.id, acao.userId) });
  if (!usuario?.email) return;
  const preco =
    acao.valorCentavos != null
      ? precoEmTexto({ centavos: acao.valorCentavos, moeda: acao.moeda ?? "USD", intervalo: "month" })
      : await precoAtual();
  await marcar(acao.userId, marca, "LEMBRETE_FIM_DO_TESTE", {
    assinaturaId: acao.assinaturaId,
    fimDoTeste: acao.fimDoTeste.toISOString(),
  });
  const email = emailTesteAcabando({
    nome: usuario.name,
    app: `${base()}/app`,
    fimDoTeste: dataPorExtenso(acao.fimDoTeste),
    preco,
  });
  void enviarEmail({ para: usuario.email, ...email }).catch((e) =>
    console.error(`[billing:${prov}] e-mail de fim do teste`, e instanceof Error ? e.message : e),
  );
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
    const assinaturaId = evento.tipo === "pago" ? (evento.assinaturaId ?? null) : null;
    const historico = assinaturaId
      ? await historicoDaAssinatura(evento.userId, prov, assinaturaId)
      : { pagou: false, teveTeste: false };
    const acoes = decidir(evento, {
      agora: new Date(),
      fimAtual: atual?.currentPeriodEnd ?? null,
      pagamentoJaLiberou: pagamentoId ? await existe(`${prov}:pago:${pagamentoId}`) : false,
      folgaJaDada: pagamentoId ? await existe(`${prov}:folga:${pagamentoId}`) : false,
      assinaturaJaPagou: historico.pagou,
      assinaturaTeveTeste: historico.teveTeste,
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
  /** Teste grátis com cartão rodando: o Pro está liberado e a primeira cobrança vem em fimDoTeste. */
  emTeste: boolean;
  fimDoTeste: string | null;
  /** Dias de teste que o próximo Checkout dá (0 = cobra na hora: cada pessoa tem um teste só). */
  diasDeTeste: number;
  /** Preço do Pro no provedor ("$7.99/month"), ou null se não deu para ler. */
  preco: string | null;
};

export async function estadoDoPro(userId: string, prov: ProvedorDeCobranca | null = provedorAtivo()): Promise<EstadoDoPro> {
  const atual = await getEntitlement(userId);
  const fim = atual?.currentPeriodEnd ?? null;
  const ativo = Boolean(atual && atual.status === "active" && atual.plan === "pro" && fim && fim.getTime() > Date.now());
  if (!prov) {
    return {
      configurado: false,
      ativo,
      ateQuando: fim?.toISOString() ?? null,
      renovaAutomatico: false,
      recusado: false,
      podeTrocarCartao: false,
      emTeste: false,
      fimDoTeste: null,
      diasDeTeste: 0,
      preco: null,
    };
  }
  const assinatura = await assinaturaQueRenova(userId, prov.id);
  const recusado = assinatura ? await renovacaoRecusada(userId, prov.id) : false;
  const fimDoTeste = await fimDoTesteAtual(userId, prov.id);
  const diasDeTeste = diasDeTesteParaAssinar(diasDeTesteDoAmbiente(process.env), await historicoDeTeste(userId));
  return {
    configurado: true,
    ativo,
    ateQuando: fim?.toISOString() ?? null,
    renovaAutomatico: Boolean(assinatura),
    recusado,
    podeTrocarCartao: Boolean(assinatura && prov.linkDeTrocaDoCartao),
    emTeste: Boolean(fimDoTeste),
    fimDoTeste: fimDoTeste?.toISOString() ?? null,
    diasDeTeste,
    preco: prov.preco ? precoEmTexto(await prov.preco().catch(() => null)) : null,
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
    // Teste grátis só para quem nunca teve teste nem assinatura (cada pessoa tem um teste só).
    const diasDeTeste = diasDeTesteParaAssinar(diasDeTesteDoAmbiente(process.env), await historicoDeTeste(user.id));
    const url = await prov.linkDeAssinatura({ userId: user.id, email: user.email, nome: user.name, base: base(), diasDeTeste });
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
  const emTeste = Boolean(await fimDoTesteAtual(userId, prov.id));
  await marcar(userId, `${prov.id}:cancel:${userId}:${randomUUID()}`, "CANCELADO_PELO_CLIENTE", { assinaturaId });
  const atual = await getEntitlement(userId);
  const ate = atual?.currentPeriodEnd ? dataPorExtenso(atual.currentPeriodEnd, false) : null;
  if (emTeste) {
    return {
      ok: true,
      mensagem: ate
        ? `Trial canceled. You won't be charged. Pro stays on until ${ate}, then your planner goes back to the free plan.`
        : "Trial canceled. You won't be charged, and your planner goes back to the free plan when the trial ends.",
    };
  }
  return {
    ok: true,
    mensagem: ate
      ? `Renewal canceled. Pro stays on until ${ate}, then your planner goes back to the free plan.`
      : "Renewal canceled. Your planner goes back to the free plan when the paid period ends.",
  };
}
