import { pedirRedefinicaoDeSenha } from "@/lib/conta";
import { SemSmtp } from "@/lib/email";

export const runtime = "nodejs";

const MENSAGEM = "Se esse e-mail tiver conta, o link para criar uma senha nova chega em alguns minutos.";

export async function POST(req: Request) {
  let email = "";
  try {
    email = String(((await req.json()) as { email?: unknown }).email ?? "");
  } catch {
    return Response.json({ erro: "Informe o e-mail." }, { status: 400 });
  }
  const base = process.env.BETTER_AUTH_URL ?? "https://smartdayz.com";
  try {
    await pedirRedefinicaoDeSenha(email, base);
    return Response.json({ ok: true, mensagem: MENSAGEM });
  } catch (error) {
    if (error instanceof SemSmtp) {
      return Response.json({ erro: "O envio de e-mail não está configurado neste servidor. Avise a Wanessa." }, { status: 503 });
    }
    console.error("[conta] redefinição de senha", error instanceof Error ? error.message : error);
    // Não revela se a conta existe: a mesma resposta vale para o cadastro e o que não existe.
    return Response.json({ ok: true, mensagem: MENSAGEM });
  }
}
