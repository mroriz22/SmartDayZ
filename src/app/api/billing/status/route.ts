import { getSessionAccess } from "@/factory/access";
import { estadoDoPro } from "@/lib/billing/pro";
import { provedorAtivo } from "@/lib/billing/provedor";

export const runtime = "nodejs";

/**
 * Para a conta na agenda: se dá para assinar o Pro agora e como está a assinatura.
 * A agenda da versão BR (/br/app) pede com ?lingua=pt. A cobrança em reais ainda não tem provedor,
 * então ali o Pro aparece "em configuração" em vez de abrir a cobrança em dólar.
 */
export async function GET(req: Request) {
  const pt = new URL(req.url).searchParams.get("lingua") === "pt";
  const prov = pt ? null : provedorAtivo();
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ configurado: Boolean(prov), logado: false });
  return Response.json({ logado: true, ...(await estadoDoPro(ctx.user.id, prov)) });
}
