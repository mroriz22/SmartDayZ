import { getSessionAccess } from "@/factory/access";
import { linkParaTrocarCartao } from "@/lib/billing/pro";
import { linguaValida } from "@/lib/lingua";

export const runtime = "nodejs";

/**
 * Devolve a página do provedor para trocar o cartão da assinatura (Customer Portal da Stripe ou,
 * no Asaas, a fatura recusada, para pagar com outro cartão).
 */
export async function POST(req: Request) {
  const lingua = linguaValida(await req.json().then((b: { lingua?: unknown }) => b?.lingua).catch(() => undefined));
  const ctx = await getSessionAccess();
  if (!ctx) {
    return Response.json(
      { erro: lingua === "pt" ? "Entre na sua conta para cuidar do seu plano." : "Sign in to manage your plan." },
      { status: 401 },
    );
  }
  const r = await linkParaTrocarCartao(ctx.user.id, lingua);
  if (!r.ok) return Response.json({ erro: r.erro }, { status: r.status });
  return Response.json({ url: r.url });
}
