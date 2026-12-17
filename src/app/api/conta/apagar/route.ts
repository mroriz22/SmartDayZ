import { getSessionAccess } from "@/factory/access";
import { asaasLigado } from "@/lib/asaas/api";
import { cancelarRenovacao } from "@/lib/asaas/pro";
import { apagarConta } from "@/lib/conta";

export const runtime = "nodejs";

/**
 * Apaga a conta e os dados dela. Antes, para a renovação no cartão: se o Asaas não confirmar
 * o cancelamento, a conta não é apagada (senão a cobrança seguiria sem ninguém para avisar).
 */
export async function POST(req: Request) {
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: "Entre na sua conta para apagar." }, { status: 401 });
  let confirmacao = "";
  try {
    confirmacao = String(((await req.json()) as { confirmacao?: unknown }).confirmacao ?? "");
  } catch {
    confirmacao = "";
  }
  if (confirmacao.trim().toUpperCase() !== "APAGAR") {
    return Response.json({ erro: 'Para confirmar, digite APAGAR.' }, { status: 400 });
  }
  if (asaasLigado()) {
    const renovacao = await cancelarRenovacao(ctx.user.id);
    if (!renovacao.ok && !renovacao.semRenovacao) {
      return Response.json({ erro: renovacao.mensagem }, { status: 409 });
    }
  }
  await apagarConta(ctx.user.id);
  return Response.json({ ok: true });
}
