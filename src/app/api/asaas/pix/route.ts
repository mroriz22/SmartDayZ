import { getSessionAccess } from "@/factory/access";
import { asaasConfigurado } from "@/lib/asaas/api";
import { criarPixDoPro } from "@/lib/asaas/pro";

export const runtime = "nodejs";

/** Gera o Pix do mês do Pro (QR e código copia e cola) para quem está logado. */
export async function POST(req: Request) {
  if (!asaasConfigurado()) {
    return Response.json({ erro: "O pagamento pelo Pix está sendo configurado. Tente mais tarde." }, { status: 503 });
  }
  const ctx = await getSessionAccess();
  if (!ctx) return Response.json({ erro: "Entre na sua conta para pagar." }, { status: 401 });

  let cpf = "";
  try {
    cpf = String(((await req.json()) as { cpf?: unknown }).cpf ?? "");
  } catch {
    return Response.json({ erro: "Informe o CPF." }, { status: 400 });
  }
  try {
    const pix = await criarPixDoPro({
      userId: ctx.user.id,
      nome: ctx.user.name || ctx.user.email,
      email: ctx.user.email,
      cpf,
    });
    return Response.json(pix);
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : String(error);
    console.error("[asaas] pix do Pro", mensagem);
    const cpfErrado = mensagem.includes("CPF");
    return Response.json(
      {
        erro: cpfErrado
          ? "Confira o CPF (11 números)."
          : "Não consegui gerar o Pix agora. Tente de novo em instantes.",
      },
      { status: cpfErrado ? 400 : 502 },
    );
  }
}
