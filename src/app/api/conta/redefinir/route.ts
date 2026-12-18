import { LinkInvalido, redefinirSenha } from "@/lib/conta";
import { linguaValida, type Lingua } from "@/lib/lingua";

const FRASES = {
  en: {
    invalido: "Invalid request.",
    incompleto: "This link is incomplete. Please request a new one.",
    curta: "Your password needs at least 8 characters.",
    expirou: "This link has expired. Request a new one from the sign-in page.",
    falha: "We couldn't change your password right now. Please try again in a moment.",
  },
  pt: {
    invalido: "Pedido inválido.",
    incompleto: "Este link está incompleto. Peça um novo.",
    curta: "A senha precisa ter pelo menos 8 caracteres.",
    expirou: "Este link expirou. Peça um novo na tela de entrar.",
    falha: "Não conseguimos trocar sua senha agora. Tente de novo daqui a pouco.",
  },
} satisfies Record<Lingua, Record<string, string>>;

export const runtime = "nodejs";

export async function POST(req: Request) {
  let corpo: { token?: unknown; senha?: unknown; lingua?: unknown };
  try {
    corpo = (await req.json()) as { token?: unknown; senha?: unknown; lingua?: unknown };
  } catch {
    return Response.json({ erro: FRASES.en.invalido }, { status: 400 });
  }
  const f = FRASES[linguaValida(corpo.lingua)];
  const token = String(corpo.token ?? "");
  const senha = String(corpo.senha ?? "");
  if (!token) return Response.json({ erro: f.incompleto }, { status: 400 });
  if (senha.length < 8) return Response.json({ erro: f.curta }, { status: 400 });
  try {
    await redefinirSenha(token, senha);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof LinkInvalido) return Response.json({ erro: f.expirou }, { status: 410 });
    console.error("[conta] troca de senha", error instanceof Error ? error.message : error);
    return Response.json({ erro: f.falha }, { status: 500 });
  }
}
