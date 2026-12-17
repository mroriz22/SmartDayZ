import { getSessionAccess } from "@/factory/access";
import { asaasLigado } from "@/lib/asaas/api";
import { estadoDoPro } from "@/lib/asaas/pro";

export const runtime = "nodejs";

/** Para a tela da conta: se o Pro é pago pelo Asaas e o que a pessoa pode fazer. */
export async function GET() {
  if (!asaasLigado()) return Response.json({ ligado: false });
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ ligado: true, logado: false });
  return Response.json({ ligado: true, logado: true, ...(await estadoDoPro(ctx.user.id)) });
}
