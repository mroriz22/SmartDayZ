import { LinkInvalido, redefinirSenha } from "@/lib/conta";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let corpo: { token?: unknown; senha?: unknown };
  try {
    corpo = (await req.json()) as { token?: unknown; senha?: unknown };
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const token = String(corpo.token ?? "");
  const senha = String(corpo.senha ?? "");
  if (!token) return Response.json({ erro: "Esse link não está completo. Peça outro." }, { status: 400 });
  if (senha.length < 8) return Response.json({ erro: "A senha precisa de pelo menos 8 caracteres." }, { status: 400 });
  try {
    await redefinirSenha(token, senha);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof LinkInvalido) return Response.json({ erro: error.message }, { status: 410 });
    console.error("[conta] troca de senha", error instanceof Error ? error.message : error);
    return Response.json({ erro: "Não consegui trocar a senha agora. Tente de novo em instantes." }, { status: 500 });
  }
}
