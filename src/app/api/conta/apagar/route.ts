import { getSessionAccess } from "@/factory/access";
import { cancelarRenovacao } from "@/lib/billing/pro";
import { apagarConta } from "@/lib/conta";
import { linguaValida } from "@/lib/lingua";

export const runtime = "nodejs";

/**
 * Apaga a conta e os dados dela. Antes, para a renovação no cartão: se o provedor não confirmar
 * o cancelamento, a conta não é apagada (senão a cobrança seguiria sem ninguém para avisar).
 */
export async function POST(req: Request) {
  // A agenda da versão BR (/br/app) manda lingua "pt" e pede para digitar APAGAR.
  let confirmacao = "";
  let pt = false;
  try {
    const corpo = (await req.json()) as { confirmacao?: unknown; lingua?: unknown };
    confirmacao = String(corpo.confirmacao ?? "");
    pt = linguaValida(corpo.lingua) === "pt";
  } catch {
    confirmacao = "";
  }
  const ctx = await getSessionAccess();
  if (!ctx) {
    return Response.json({ erro: pt ? "Entre na sua conta para apagá-la." : "Sign in to delete your account." }, { status: 401 });
  }
  if (!["DELETE", "APAGAR"].includes(confirmacao.trim().toUpperCase())) {
    return Response.json({ erro: pt ? "Para confirmar, digite APAGAR." : "To confirm, type DELETE." }, { status: 400 });
  }
  const renovacao = await cancelarRenovacao(ctx.user.id, pt ? "pt" : "en");
  if (!renovacao.ok && !renovacao.semRenovacao) {
    return Response.json({ erro: renovacao.mensagem }, { status: 409 });
  }
  await apagarConta(ctx.user.id);
  return Response.json({ ok: true });
}
