import { getSessionAccess } from "@/factory/access";
import { cancelarRenovacao } from "@/lib/asaas/pro";

export const runtime = "nodejs";

/** Para a renovação do Pro no cartão. O plano segue até o fim do mês já pago. */
export async function POST() {
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ ok: false, mensagem: "Entre na sua conta." }, { status: 401 });
  const resultado = await cancelarRenovacao(ctx.user.id);
  return Response.json(resultado, { status: resultado.ok ? 200 : 409 });
}
