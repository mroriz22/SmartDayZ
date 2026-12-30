import { getSessionAccess } from "@/factory";
import { contar, ipDoPedido, lerTextoAte } from "@/lib/limites";
import { linguaValida } from "@/lib/lingua";
import { CORPO_MAXIMO, lerAssinatura, lerLista } from "@/lib/product/lembretes";
import { aparelhosDaConta, chavesDoAviso, guardarLista, tirarAparelho } from "@/lib/product/lembretes-envio";
import { redis, redisKey } from "@/lib/redis";

export const runtime = "nodejs";

/*
 * Lembrete na hora. Funciona sem conta: quem prova que o aparelho é dele é o endereço do aviso, que
 * só o próprio navegador conhece. Com conta que sincroniza (Pro), a lista é da conta.
 */

const POR_IP_POR_HORA = 600;
const HOST_DE_TESTE = process.env.LEMBRETE_HOST_DE_TESTE ?? "";
const json = (corpo: unknown, status = 200) => Response.json(corpo, { status });

async function contaQueSincroniza(): Promise<string | null> {
  const ctx = await getSessionAccess();
  return ctx?.access.allowed ? ctx.user.id : null;
}

/** A chave para o navegador assinar e quantos aparelhos da conta já têm o lembrete ligado. */
export async function GET() {
  const [{ publica }, conta] = await Promise.all([chavesDoAviso(), contaQueSincroniza()]);
  return json({ chave: publica, aparelhos: conta ? await aparelhosDaConta(conta) : 0 });
}

/** Guarda a lista de horários (e o aparelho, quando ele manda a assinatura). */
export async function POST(req: Request) {
  const ip = ipDoPedido(req.headers) ?? "sem-ip";
  const hora = Math.floor(Date.now() / 3_600_000);
  const total = await contar(redis(), redisKey(`lembrete:ip:${ip}:${hora}`), 2 * 60 * 60);
  if (total !== null && total > POR_IP_POR_HORA) return json({ erro: "limite" }, 429);

  const texto = await lerTextoAte(req, CORPO_MAXIMO);
  if (texto === null) return json({ erro: "tamanho" }, 413);
  let corpo: { assinatura?: unknown; itens?: unknown; lingua?: unknown };
  try {
    corpo = JSON.parse(texto);
  } catch {
    return json({ erro: "corpo" }, 400);
  }
  if (!corpo || typeof corpo !== "object") return json({ erro: "corpo" }, 400);

  const assinatura = corpo.assinatura ? lerAssinatura(corpo.assinatura, HOST_DE_TESTE) : null;
  if (corpo.assinatura && !assinatura) return json({ erro: "assinatura" }, 400);
  const userId = await contaQueSincroniza();
  if (!assinatura && !userId) return json({ erro: "sem dono" }, 401);
  const itens = lerLista(corpo.itens, Date.now(), userId !== null);
  if (!itens) return json({ erro: "itens" }, 400);

  const { aparelhos } = await guardarLista({ assinatura, userId, lingua: linguaValida(corpo.lingua), itens });
  return json({ ok: true, guardados: aparelhos ? itens.length : 0, aparelhos });
}

/** Desliga neste aparelho e apaga os horários dele. */
export async function DELETE(req: Request) {
  const texto = await lerTextoAte(req, 4096);
  let endpoint: unknown;
  try {
    endpoint = JSON.parse(texto ?? "").endpoint;
  } catch {
    return json({ erro: "corpo" }, 400);
  }
  if (typeof endpoint !== "string") return json({ erro: "corpo" }, 400);
  await tirarAparelho(endpoint);
  return json({ ok: true });
}
