import { receberEventos } from "@/lib/billing/pro";
import { provedoresLigados } from "@/lib/billing/ativo";

export const runtime = "nodejs";

/**
 * Aviso (webhook) do provedor de pagamento: https://smartdayz.com/api/billing/webhook/<id>
 * (stripe na versão em inglês; asaas na versão BR, pelo roteador dos SaaS). Só responde o provedor
 * ligado em BILLING_PROVIDER ou BILLING_PROVIDER_BR; ele confere a assinatura ou o token do aviso.
 */
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const prov = provedoresLigados().find((p) => p.id === provider);
  if (!prov) return Response.json({ erro: "unknown provider" }, { status: 404 });
  const lido = await prov.lerAviso(req);
  if (!lido.ok) return Response.json({ erro: lido.motivo }, { status: lido.status });
  const resultados = await receberEventos(prov.id, lido.eventos);
  return Response.json({ ok: true, resultados });
}
