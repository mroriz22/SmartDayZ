import { getSessionAccess } from "@/factory/access";
import { estadoDoPro } from "@/lib/billing/pro";
import { provedorAtivo } from "@/lib/billing/ativo";
import { linguaValida } from "@/lib/lingua";

export const runtime = "nodejs";

/**
 * Para a conta na agenda: se dá para assinar o Pro agora e como está a assinatura.
 * A agenda da versão BR (/br/app) pede com ?lingua=pt e recebe o estado da cobrança em real
 * (BILLING_PROVIDER_BR); a de fora, o da cobrança em dólar (BILLING_PROVIDER, ainda sem provedor).
 */
export async function GET(req: Request) {
  const prov = provedorAtivo(linguaValida(new URL(req.url).searchParams.get("lingua")));
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ configurado: Boolean(prov), logado: false });
  return Response.json({ logado: true, ...(await estadoDoPro(ctx.user.id, prov)) });
}
