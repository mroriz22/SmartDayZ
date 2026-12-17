import { receberEventos } from "@/lib/billing/pro";
import { provedorAtivo } from "@/lib/billing/provedor";

export const runtime = "nodejs";

/**
 * Aviso (webhook) do provedor de pagamento: https://smartdayz.com/api/billing/webhook/<id>.
 * Só o provedor ligado em BILLING_PROVIDER responde; ele confere a assinatura do aviso.
 */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const prov = provedorAtivo();
  if (!prov || prov.id !== provider) return Response.json({ erro: "unknown provider" }, { status: 404 });
  const lido = await prov.lerAviso(req);
  if (!lido.ok) return Response.json({ erro: lido.motivo }, { status: lido.status });
  const resultados = await receberEventos(prov.id, lido.eventos);
  return Response.json({ ok: true, resultados });
}
