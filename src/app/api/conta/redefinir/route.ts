import { LinkInvalido, redefinirSenha } from "@/lib/conta";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let corpo: { token?: unknown; senha?: unknown };
  try {
    corpo = (await req.json()) as { token?: unknown; senha?: unknown };
  } catch {
    return Response.json({ erro: "Invalid request." }, { status: 400 });
  }
  const token = String(corpo.token ?? "");
  const senha = String(corpo.senha ?? "");
  if (!token) return Response.json({ erro: "This link is incomplete. Please request a new one." }, { status: 400 });
  if (senha.length < 8) return Response.json({ erro: "Your password needs at least 8 characters." }, { status: 400 });
  try {
    await redefinirSenha(token, senha);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof LinkInvalido) return Response.json({ erro: error.message }, { status: 410 });
    console.error("[conta] troca de senha", error instanceof Error ? error.message : error);
    return Response.json({ erro: "We couldn't change your password right now. Please try again in a moment." }, { status: 500 });
  }
}
