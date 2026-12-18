import { pedirRedefinicaoDeSenha } from "@/lib/conta";
import { SemSmtp } from "@/lib/email";
import { ipDoPedido } from "@/lib/limites";
import { linguaValida, type Lingua } from "@/lib/lingua";

export const runtime = "nodejs";

const FRASES = {
  en: {
    ok: "If this email has an account, the link to create a new password will arrive in a few minutes.",
    semEmail: "Please enter your email.",
    semSmtp: "Email sending isn't set up on this server yet. Please contact support.",
  },
  pt: {
    ok: "Se este e-mail tiver conta, o link para criar uma senha nova chega em alguns minutos.",
    semEmail: "Digite seu e-mail.",
    semSmtp: "O envio de e-mail ainda não está pronto neste servidor. Fale com o suporte.",
  },
} satisfies Record<Lingua, Record<string, string>>;

export async function POST(req: Request) {
  let email = "";
  let lingua: Lingua = "en";
  try {
    const corpo = (await req.json()) as { email?: unknown; lingua?: unknown };
    email = String(corpo.email ?? "");
    lingua = linguaValida(corpo.lingua);
  } catch {
    return Response.json({ erro: FRASES.en.semEmail }, { status: 400 });
  }
  const f = FRASES[lingua];
  const base = process.env.BETTER_AUTH_URL ?? "https://smartdayz.com";
  try {
    // Acima do limite por e-mail ou por IP a resposta é a mesma: só o e-mail não sai.
    await pedirRedefinicaoDeSenha(email, base, ipDoPedido(req.headers), lingua);
    return Response.json({ ok: true, mensagem: f.ok });
  } catch (error) {
    if (error instanceof SemSmtp) {
      return Response.json({ erro: f.semSmtp }, { status: 503 });
    }
    console.error("[conta] redefinição de senha", error instanceof Error ? error.message : error);
    // Não revela se a conta existe: a mesma resposta vale para o cadastro e o que não existe.
    return Response.json({ ok: true, mensagem: f.ok });
  }
}
