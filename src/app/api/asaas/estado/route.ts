import { getSessionAccess } from "@/factory/access";
import { asaasConfigurado } from "@/lib/asaas/api";
import { estadoDoPro } from "@/lib/asaas/pro";

export const runtime = "nodejs";

/** Para a agenda: se o pagamento do Pro já está configurado e o que a pessoa pode fazer. */
export async function GET() {
  const configurado = asaasConfigurado();
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ configurado, logado: false });
  return Response.json({ configurado, logado: true, ...(await estadoDoPro(ctx.user.id)) });
}
