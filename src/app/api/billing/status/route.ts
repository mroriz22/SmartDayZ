import { getSessionAccess } from "@/factory/access";
import { estadoDoPro } from "@/lib/billing/pro";
import { provedorAtivo } from "@/lib/billing/provedor";

export const runtime = "nodejs";

/** Para a conta na agenda: se dá para assinar o Pro agora e como está a assinatura. */
export async function GET() {
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ configurado: Boolean(provedorAtivo()), logado: false });
  return Response.json({ logado: true, ...(await estadoDoPro(ctx.user.id)) });
}
