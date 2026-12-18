import { pedirRedefinicaoDeSenha } from "@/lib/conta";
import { SemSmtp } from "@/lib/email";
import { ipDoPedido } from "@/lib/limites";

export const runtime = "nodejs";

const MENSAGEM = "If this email has an account, the link to create a new password will arrive in a few minutes.";

export async function POST(req: Request) {
  let email = "";
  try {
    email = String(((await req.json()) as { email?: unknown }).email ?? "");
  } catch {
    return Response.json({ erro: "Please enter your email." }, { status: 400 });
  }
  const base = process.env.BETTER_AUTH_URL ?? "https://smartdayz.com";
  try {
    // Acima do limite por e-mail ou por IP a resposta é a mesma: só o e-mail não sai.
    await pedirRedefinicaoDeSenha(email, base, ipDoPedido(req.headers));
    return Response.json({ ok: true, mensagem: MENSAGEM });
  } catch (error) {
    if (error instanceof SemSmtp) {
      return Response.json({ erro: "Email sending isn't set up on this server yet. Please contact support." }, { status: 503 });
    }
    console.error("[conta] redefinição de senha", error instanceof Error ? error.message : error);
    // Não revela se a conta existe: a mesma resposta vale para o cadastro e o que não existe.
    return Response.json({ ok: true, mensagem: MENSAGEM });
  }
}
