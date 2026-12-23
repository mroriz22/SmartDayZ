import { createHash } from "node:crypto";

/**
 * Limites de uso contados no Redis, em janela fixa: a chave leva o dia ou a hora (UTC) e cada
 * pedido faz INCR + EXPIRE. Falha aberta: se o Redis cair ou demorar, o pedido segue sem limite,
 * porque o limite protege custo e abuso e nunca pode derrubar o app.
 *
 * Sem import de "@/": os testes (scripts/testes/limites.test.mjs) carregam este arquivo direto
 * no node, com um Redis de mentira. As rotas passam redis() e redisKey() de @/lib/redis.
 */

/** O pedaço do cliente do Redis (ioredis) que o contador usa. */
export type Contador = {
  incr(chave: string): Promise<number>;
  expire(chave: string, segundos: number): Promise<number>;
};

/** Põe o prefixo do app na chave (redisKey de @/lib/redis). */
export type Prefixo = (sufixo: string) => string;

/** Quanto o contador espera o Redis antes de deixar o pedido seguir sem limite. */
export const ESPERA_DO_REDIS_MS = 1000;

/**
 * Soma 1 na chave e devolve o total, ou null quando o Redis falhou ou não respondeu a tempo.
 * O EXPIRE vai em todo pedido: a chave muda a cada janela, então renovar o prazo não estica o limite,
 * e uma chave que ficou sem prazo (queda entre os dois comandos) ganha o prazo no pedido seguinte.
 */
export async function contar(
  redis: Contador,
  chave: string,
  segundos: number,
  esperaMs = ESPERA_DO_REDIS_MS,
): Promise<number | null> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const tempo = new Promise<null>((fim) => {
    relogio = setTimeout(() => fim(null), esperaMs);
  });
  // Os dois saem juntos pela mesma conexão e o Redis roda na ordem: INCR cria a chave, EXPIRE põe o prazo.
  const conta = (async () => {
    const [total] = await Promise.all([redis.incr(chave), redis.expire(chave, segundos)]);
    return Number.isFinite(total) ? total : null;
  })().catch(() => null);
  try {
    return await Promise.race([conta, tempo]);
  } finally {
    clearTimeout(relogio);
  }
}

// ---------- IA do Pro ----------

/**
 * Pedidos de IA por conta por mês (calendário, UTC), somando "resolve" e "tip" (decisão da Wanessa em
 * 18/12/2026, no lugar de 15 por dia). No Claude Haiku 5.5, de US$ 0,0003 a 0,0007 por pedido: quem usa
 * tudo custa no máximo uns US$ 0,02 a 0,04 por mês, perto de 1% do ticket médio do Pro.
 */
export const IA_POR_MES = 60;

export function mesUtc(agora: Date): string {
  return agora.toISOString().slice(0, 7);
}

/** Dia 1º do mês seguinte, meia-noite UTC: quando a cota da IA volta a zero. */
export function inicioDoProximoMes(agora: Date): Date {
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 1));
}

/** Segundos até a cota voltar (vai no Retry-After). */
export function segundosAteProximoMes(agora: Date): number {
  return Math.max(1, Math.ceil((inicioDoProximoMes(agora).getTime() - agora.getTime()) / 1000));
}

/** "January 1": o dia em que a cota volta, para o aviso em inglês. */
export function diaDaVolta(agora: Date, lingua: "en" | "pt" = "en"): string {
  return inicioDoProximoMes(agora).toLocaleDateString(lingua === "pt" ? "pt-BR" : "en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Conta um pedido de IA da conta. Passou da cota do mês: false. Sem Redis: true (segue sem teto). */
export async function cabeNoTetoDaIa(
  redis: Contador,
  prefixo: Prefixo,
  userId: string,
  agora = new Date(),
): Promise<boolean> {
  const total = await contar(redis, prefixo(`ia:${userId}:${mesUtc(agora)}`), 35 * 24 * 60 * 60);
  return total === null || total <= IA_POR_MES;
}

// ---------- esqueci a senha ----------

/** Links de senha por e-mail por hora. */
export const SENHA_POR_EMAIL_POR_HORA = 3;
/** Pedidos de link de senha por IP por hora (exista ou não a conta). */
export const SENHA_POR_IP_POR_HORA = 10;

/** E-mail e IP entram no Redis só como resumo, nunca o texto. */
function resumo(valor: string): string {
  return createHash("sha256").update(valor).digest("hex").slice(0, 32);
}

/**
 * Conta um pedido de link de senha por e-mail e por IP, na hora cheia (UTC). Devolve false quando
 * um dos dois passou do limite: a rota responde igual e só não manda o e-mail. Sem Redis: true.
 */
export async function podeMandarLinkDeSenha(
  redis: Contador,
  prefixo: Prefixo,
  email: string,
  ip: string | null,
  agora = new Date(),
): Promise<boolean> {
  const hora = Math.floor(agora.getTime() / 3_600_000);
  const prazo = 2 * 60 * 60;
  const [porEmail, porIp] = await Promise.all([
    contar(redis, prefixo(`senha:email:${resumo(email.trim().toLowerCase())}:${hora}`), prazo),
    ip ? contar(redis, prefixo(`senha:ip:${resumo(ip)}:${hora}`), prazo) : Promise.resolve(null),
  ]);
  if (porEmail !== null && porEmail > SENHA_POR_EMAIL_POR_HORA) return false;
  if (porIp !== null && porIp > SENHA_POR_IP_POR_HORA) return false;
  return true;
}

/**
 * IP de quem pediu. Em produção o proxy do Coolify grava no x-forwarded-for o IP que ele viu e
 * descarta ou deixa à esquerda o que a pessoa mandou; por isso vale o último da lista.
 */
export function ipDoPedido(cabecalhos: Headers): string | null {
  const lista = (cabecalhos.get("x-forwarded-for") ?? "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  return lista[lista.length - 1] || cabecalhos.get("x-real-ip")?.trim() || null;
}

// ---------- corpo dos pedidos ----------

/**
 * Teto do corpo do POST do snapshot. A agenda guarda tudo, até o que já foi feito: ~225 bytes por
 * item, então um ano de uso pesado (12 itens por dia, 3 agendas) dá ~1 MB. 2 MB deixa folga para
 * dois anos assim e ainda barra um envio gigante antes de ir para a memória e o banco.
 */
export const SNAPSHOT_MAX_BYTES = 2 * 1024 * 1024;

/**
 * Lê o corpo como texto, até `limite` bytes. Passou disso (pelo content-length ou contando
 * enquanto lê): null, sem guardar o resto na memória.
 */
export async function lerTextoAte(req: Request, limite: number): Promise<string | null> {
  const declarado = Number(req.headers.get("content-length"));
  if (Number.isFinite(declarado) && declarado > limite) return null;
  if (!req.body) return "";
  const leitor = req.body.getReader();
  const pedacos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > limite) {
      await leitor.cancel().catch(() => undefined);
      return null;
    }
    pedacos.push(value);
  }
  const junto = new Uint8Array(total);
  let pos = 0;
  for (const p of pedacos) {
    junto.set(p, pos);
    pos += p.byteLength;
  }
  return new TextDecoder().decode(junto);
}
