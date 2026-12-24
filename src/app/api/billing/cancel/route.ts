import { getSessionAccess } from "@/factory/access";
import { cancelarRenovacao } from "@/lib/billing/pro";
import { linguaValida } from "@/lib/lingua";

export const runtime = "nodejs";

/** Para a renovação automática. O Pro segue até o fim do período pago. */
export async function POST(req: Request) {
  const lingua = linguaValida(await req.json().then((b: { lingua?: unknown }) => b?.lingua).catch(() => undefined));
  const ctx = await getSessionAccess();
  if (!ctx) {
    return Response.json(
      { erro: lingua === "pt" ? "Entre na sua conta para cuidar do seu plano." : "Sign in to manage your plan." },
      { status: 401 },
    );
  }
  const r = await cancelarRenovacao(ctx.user.id, lingua);
  return Response.json({ ok: r.ok, mensagem: r.mensagem }, { status: r.ok || r.semRenovacao ? 200 : 502 });
}
