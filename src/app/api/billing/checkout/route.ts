import { getSessionAccess } from "@/factory/access";
import { linkParaAssinar } from "@/lib/billing/pro";

export const runtime = "nodejs";

/** Devolve a página do provedor para assinar o Pro. Sem provedor ligado: 503 com o aviso. */
export async function POST() {
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: "Sign in to subscribe." }, { status: 401 });
  const r = await linkParaAssinar({ id: ctx.user.id, email: ctx.user.email, name: ctx.user.name });
  if (!r.ok) return Response.json({ erro: r.erro }, { status: r.status });
  return Response.json({ url: r.url });
}
