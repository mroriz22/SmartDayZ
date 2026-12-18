import { getSessionAccess } from "@/factory/access";
import { linkParaAssinar } from "@/lib/billing/pro";
import { linguaValida } from "@/lib/lingua";

export const runtime = "nodejs";

/**
 * Devolve a página do provedor para assinar o Pro. Sem provedor ligado: 503 com o aviso.
 * A agenda da versão BR manda lingua "pt": a cobrança em reais ainda não tem provedor, então 503.
 */
export async function POST(req: Request) {
  let pt = false;
  try {
    pt = linguaValida(((await req.json()) as { lingua?: unknown }).lingua) === "pt";
  } catch {
    pt = false;
  }
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: pt ? "Entre na sua conta para assinar." : "Sign in to subscribe." }, { status: 401 });
  if (pt) {
    return Response.json(
      { erro: "O pagamento do Pro em reais está sendo configurado. O teste grátis e o plano grátis seguem normais." },
      { status: 503 },
    );
  }
  const r = await linkParaAssinar({ id: ctx.user.id, email: ctx.user.email, name: ctx.user.name });
  if (!r.ok) return Response.json({ erro: r.erro }, { status: r.status });
  return Response.json({ url: r.url });
}
