import { getSessionAccess } from "@/factory/access";
import { asaasConfigurado } from "@/lib/asaas/api";
import { criarLinkDoCartao } from "@/lib/asaas/pro";

export const runtime = "nodejs";

/** Página de pagamento do cartão no Asaas (assinatura mensal) para quem está logado. */
export async function POST() {
  if (!asaasConfigurado()) {
    return Response.json({ erro: "O pagamento no cartão está sendo configurado. Tente mais tarde." }, { status: 503 });
  }
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: "Entre na sua conta para assinar." }, { status: 401 });
  const base = (process.env.BETTER_AUTH_URL ?? "https://smartdayz.com").replace(/\/$/, "");
  try {
    return Response.json(await criarLinkDoCartao({ userId: ctx.user.id, base }));
  } catch (error) {
    console.error("[asaas] checkout do Pro", error instanceof Error ? error.message : error);
    return Response.json({ erro: "Não consegui abrir o pagamento agora. Tente de novo em instantes." }, { status: 502 });
  }
}
