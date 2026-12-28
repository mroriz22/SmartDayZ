import { getSessionAccess } from "@/factory/access";
import { linkParaAssinar } from "@/lib/billing/pro";
import { linguaValida } from "@/lib/lingua";

export const runtime = "nodejs";

/**
 * Devolve a página do provedor para assinar o Pro: a da cobrança em dólar ou, com lingua "pt"
 * (agenda da versão BR), a da cobrança em real. Sem provedor ligado: 503 com o aviso.
 */
export async function POST(req: Request) {
  const lingua = linguaValida(await req.json().then((b: { lingua?: unknown }) => b?.lingua).catch(() => undefined));
  const ctx = await getSessionAccess();
  if (!ctx) {
    return Response.json({ erro: lingua === "pt" ? "Entre na sua conta para assinar." : "Sign in to subscribe." }, { status: 401 });
  }
  const r = await linkParaAssinar({ id: ctx.user.id, email: ctx.user.email, name: ctx.user.name }, lingua);
  if (!r.ok) return Response.json({ erro: r.erro }, { status: r.status });
  return Response.json({ url: r.url });
}
