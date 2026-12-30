import { createHash } from "node:crypto";
import { and, eq, inArray, isNull, lt, lte, notExists, sql } from "drizzle-orm";
import webpush from "web-push";
import { db } from "@/lib/db";
import { lembrete, lembreteAparelho, lembreteChave } from "@/lib/product-schema";
import type { Lingua } from "@/lib/lingua";
import type { Assinatura, Item } from "./lembretes";
import { garantirTabelas } from "./lembretes-tabelas";

/*
 * Lembrete na hora, a parte do servidor: guarda a lista de cada aparelho (ou da conta, no Pro) e
 * manda o aviso no horário. O aviso de quem não é Pro leva só o código do item: o service worker
 * (public/sw.js) acha o título no próprio aparelho.
 */

const CONTATO = "mailto:lab2appz.contato@gmail.com";
/** Servidor parado (troca de versão) não perde o aviso por pouco; atrasou mais que isso, não manda. */
const ATRASO_MAXIMO_MS = 10 * 60_000;
/** Celular sem rede: o serviço de aviso guarda por até uma hora. */
const VALIDADE_S = 60 * 60;
const MUDO_POR_DIAS = 90;
/**
 * O Google responde 410 ("não existe mais") para um aparelho que acabou de ligar, por até uns 10
 * segundos, e depois passa a aceitar (medido em 30/12/2026). Por isso quem deu sinal há pouco não é
 * esquecido: o envio insiste por cerca de 18 segundos.
 */
const NOVO_POR_MS = 10 * 60_000;
const INSISTE_NO_NOVO = 7;
const PAUSA_MS = 3000;

type Aparelho = typeof lembreteAparelho.$inferSelect;

let chaves: { publica: string; privada: string } | null = null;

/** As chaves nascem na primeira vez e ficam no banco: nada para configurar no servidor. */
export async function chavesDoAviso() {
  if (chaves) return chaves;
  await garantirTabelas();
  const ler = async () => (await db().select().from(lembreteChave).where(eq(lembreteChave.id, "atual")).limit(1))[0];
  let linha = await ler();
  if (!linha) {
    const nova = webpush.generateVAPIDKeys();
    await db()
      .insert(lembreteChave)
      .values({ id: "atual", publica: nova.publicKey, privada: nova.privateKey })
      .onConflictDoNothing(); // dois servidores ao mesmo tempo: vale a primeira
    linha = await ler();
  }
  return (chaves = { publica: linha!.publica, privada: linha!.privada });
}

export const idDoAparelho = (endpoint: string) =>
  createHash("sha256").update(endpoint).digest("hex").slice(0, 40);

const linhas = (itens: Item[], dono: { aparelhoId: string } | { userId: string }) =>
  itens.map((i) => ({ ...dono, item: i.id, em: new Date(i.em), titulo: i.titulo, corpo: i.corpo }));

/** Conta que ficou sem aparelho com o lembrete ligado: a lista dela não serve para nada. */
async function limparContaSemAparelho(userId: string) {
  await db()
    .delete(lembrete)
    .where(
      and(
        eq(lembrete.userId, userId),
        notExists(db().select({ um: sql`1` }).from(lembreteAparelho).where(eq(lembreteAparelho.userId, userId))),
      ),
    );
}

/**
 * Troca a lista inteira pela que o aparelho mandou. `userId` só vem quando a conta sincroniza (Pro):
 * aí a lista é da conta e toca em todos os aparelhos dela. Sem `assinatura`, é um aparelho da conta
 * com o lembrete desligado contando o que mudou (o computador que marca, o celular que toca).
 */
export async function guardarLista(args: {
  assinatura: Assinatura | null;
  userId: string | null;
  lingua: Lingua;
  itens: Item[];
}): Promise<{ aparelhos: number }> {
  await garantirTabelas();
  const { assinatura, userId, lingua, itens } = args;
  let contaAntiga: string | null = null;
  const aparelhos = await db().transaction(async (tx) => {
    const id = assinatura ? idDoAparelho(assinatura.endpoint) : null;
    if (assinatura && id) {
      const [antes] = await tx.select().from(lembreteAparelho).where(eq(lembreteAparelho.id, id)).limit(1);
      if (antes?.userId && antes.userId !== userId) contaAntiga = antes.userId;
      const valores = {
        userId,
        endpoint: assinatura.endpoint,
        p256dh: assinatura.keys.p256dh,
        auth: assinatura.keys.auth,
        lingua,
        vistoEm: new Date(),
      };
      await tx
        .insert(lembreteAparelho)
        .values({ id, ...valores })
        .onConflictDoUpdate({ target: lembreteAparelho.id, set: valores });
      await tx.delete(lembrete).where(eq(lembrete.aparelhoId, id));
    }
    if (!userId) {
      if (id && itens.length) await tx.insert(lembrete).values(linhas(itens, { aparelhoId: id }));
      return id ? 1 : 0;
    }
    // duas abas da mesma conta salvando juntas: uma espera a outra, senão a lista sairia em dobro
    await tx.execute(sql`SELECT pg_advisory_xact_lock(7236002, hashtext(${userId}))`);
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(lembreteAparelho)
      .where(eq(lembreteAparelho.userId, userId));
    await tx.delete(lembrete).where(eq(lembrete.userId, userId));
    if (n && itens.length) await tx.insert(lembrete).values(linhas(itens, { userId }));
    return n;
  });
  if (contaAntiga) await limparContaSemAparelho(contaAntiga);
  return { aparelhos };
}

export async function aparelhosDaConta(userId: string): Promise<number> {
  await garantirTabelas();
  const [{ n }] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(lembreteAparelho)
    .where(eq(lembreteAparelho.userId, userId));
  return n;
}

export async function tirarAparelho(endpoint: string): Promise<void> {
  await garantirTabelas();
  const [saiu] = await db()
    .delete(lembreteAparelho)
    .where(eq(lembreteAparelho.id, idDoAparelho(endpoint)))
    .returning();
  if (saiu?.userId) await limparContaSemAparelho(saiu.userId);
}

type Aviso = { item: string; em: number; titulo?: string | null; corpo?: string | null };

/** Manda um aviso para um aparelho. Endereço que não existe mais (404, 410) é esquecido, menos o que acabou de ligar. */
async function mandar(a: Aparelho, aviso: Aviso, tentativas = 2, jaForam = 0): Promise<boolean> {
  const { publica, privada } = await chavesDoAviso();
  const carga = JSON.stringify({
    i: aviso.item,
    e: aviso.em,
    l: a.lingua,
    ...(aviso.titulo ? { t: aviso.titulo, c: aviso.corpo ?? "" } : {}),
  });
  try {
    const p = webpush.generateRequestDetails(
      { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
      carga,
      { vapidDetails: { subject: CONTATO, publicKey: publica, privateKey: privada }, TTL: VALIDADE_S, urgency: "high" },
    );
    const r = await fetch(p.endpoint, {
      method: p.method,
      headers: p.headers as Record<string, string>,
      body: p.body ? new Uint8Array(p.body) : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok) return true;
    if (r.status === 404 || r.status === 410) {
      if (Date.now() - a.vistoEm.getTime() > NOVO_POR_MS) {
        await tirarAparelho(a.endpoint);
        return false;
      }
      tentativas = INSISTE_NO_NOVO - jaForam;
    } else if (r.status !== 429 && r.status < 500) {
      console.error(`[lembrete] o serviço de aviso recusou (${r.status})`);
      return false;
    }
  } catch (e) {
    if (tentativas <= 1) console.error("[lembrete] envio", e instanceof Error ? e.message : e);
  }
  if (tentativas <= 1) return false;
  await new Promise((f) => setTimeout(f, PAUSA_MS));
  return mandar(a, aviso, tentativas - 1, jaForam + 1);
}

/** O aviso de teste do botão "Testar". Só para um aparelho que já está ligado. */
export async function mandarTeste(endpoint: string): Promise<boolean> {
  await garantirTabelas();
  const [a] = await db()
    .select()
    .from(lembreteAparelho)
    .where(eq(lembreteAparelho.id, idDoAparelho(endpoint)))
    .limit(1);
  return a ? mandar(a, { item: "teste", em: Date.now() }, 1) : false;
}

/**
 * Manda o que chegou a hora. A linha sai do banco antes do envio, num comando só: dois servidores
 * ligados ao mesmo tempo (na troca de versão) nunca mandam o mesmo aviso duas vezes.
 */
export async function mandarOsDaHora(agora = new Date()): Promise<number> {
  await garantirTabelas();
  const saindo = await db().delete(lembrete).where(lte(lembrete.em, agora)).returning();
  const valem = saindo.filter((l) => agora.getTime() - l.em.getTime() <= ATRASO_MAXIMO_MS);
  if (!valem.length) return 0;
  const ids = [...new Set(valem.flatMap((l) => l.aparelhoId ?? []))];
  const contas = [...new Set(valem.flatMap((l) => l.userId ?? []))];
  const aparelhos = [
    ...(ids.length ? await db().select().from(lembreteAparelho).where(inArray(lembreteAparelho.id, ids)) : []),
    ...(contas.length ? await db().select().from(lembreteAparelho).where(inArray(lembreteAparelho.userId, contas)) : []),
  ];
  const envios = valem.flatMap((l) =>
    aparelhos
      .filter((a) => (l.userId ? a.userId === l.userId : a.id === l.aparelhoId))
      .map((a) => ({ a, aviso: { item: l.item, em: l.em.getTime(), titulo: l.titulo, corpo: l.corpo } })),
  );
  let foram = 0;
  for (let i = 0; i < envios.length; i += 20) {
    const lote = await Promise.all(envios.slice(i, i + 20).map((e) => mandar(e.a, e.aviso)));
    foram += lote.filter(Boolean).length;
  }
  return foram;
}

/** Aparelho sem conta que não abre a agenda há meses: a lista dele já acabou. */
export async function esquecerAparelhosMudos(): Promise<void> {
  await garantirTabelas();
  await db()
    .delete(lembreteAparelho)
    .where(
      and(isNull(lembreteAparelho.userId), lt(lembreteAparelho.vistoEm, new Date(Date.now() - MUDO_POR_DIAS * 86_400_000))),
    );
}

const globalDoRelogio = globalThis as unknown as { __lembretes?: ReturnType<typeof setInterval> };

/** Liga o relógio dos lembretes: olha a cada 10 segundos se chegou a hora de algum. */
export function ligarRelogio(): void {
  if (globalDoRelogio.__lembretes) return;
  let rodando = false;
  let voltas = 0;
  const volta = async () => {
    if (rodando) return; // a volta anterior ainda está mandando
    rodando = true;
    try {
      await mandarOsDaHora();
      if (voltas++ % 8640 === 0) await esquecerAparelhosMudos(); // uma vez por dia
    } catch (e) {
      console.error("[lembrete]", e instanceof Error ? e.message : e);
    } finally {
      rodando = false;
    }
  };
  globalDoRelogio.__lembretes = setInterval(volta, 10_000);
  globalDoRelogio.__lembretes.unref?.();
  void volta();
}
