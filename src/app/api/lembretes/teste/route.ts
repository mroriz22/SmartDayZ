import { contar, lerTextoAte } from "@/lib/limites";
import { idDoAparelho, mandarTeste } from "@/lib/product/lembretes-envio";
import { redis, redisKey } from "@/lib/redis";

export const runtime = "nodejs";

const POR_HORA = 10;

/** Manda um aviso de teste para o aparelho que pediu, pelo mesmo caminho do lembrete de verdade. */
export async function POST(req: Request) {
  const texto = await lerTextoAte(req, 4096);
  let endpoint: unknown;
  try {
    endpoint = JSON.parse(texto ?? "").endpoint;
  } catch {
    return Response.json({ erro: "corpo" }, { status: 400 });
  }
  if (typeof endpoint !== "string") return Response.json({ erro: "corpo" }, { status: 400 });
  const hora = Math.floor(Date.now() / 3_600_000);
  const total = await contar(redis(), redisKey(`lembrete:teste:${idDoAparelho(endpoint)}:${hora}`), 2 * 60 * 60);
  if (total !== null && total > POR_HORA) return Response.json({ erro: "limite" }, { status: 429 });
  const ok = await mandarTeste(endpoint);
  return Response.json({ ok }, { status: ok ? 200 : 502 });
}
