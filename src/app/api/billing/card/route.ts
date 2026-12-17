import { getSessionAccess } from "@/factory/access";
import { linkParaTrocarCartao } from "@/lib/billing/pro";

export const runtime = "nodejs";

/** Devolve a página do provedor para trocar o cartão da assinatura (Customer Portal da Stripe). */
export async function POST() {
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: "Sign in to manage your plan." }, { status: 401 });
  const r = await linkParaTrocarCartao(ctx.user.id);
  if (!r.ok) return Response.json({ erro: r.erro }, { status: r.status });
  return Response.json({ url: r.url });
}
