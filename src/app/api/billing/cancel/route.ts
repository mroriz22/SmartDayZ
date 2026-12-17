import { getSessionAccess } from "@/factory/access";
import { cancelarRenovacao } from "@/lib/billing/pro";

export const runtime = "nodejs";

/** Para a renovação automática. O Pro segue até o fim do período pago. */
export async function POST() {
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: "Sign in to manage your plan." }, { status: 401 });
  const r = await cancelarRenovacao(ctx.user.id);
  return Response.json({ ok: r.ok, mensagem: r.mensagem }, { status: r.ok || r.semRenovacao ? 200 : 502 });
}
