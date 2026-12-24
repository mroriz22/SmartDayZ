import { and, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { provedorAtivo } from "@/lib/billing/ativo";
import { db, schema } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Cadastro da versão BR. É o mesmo cadastro do login (/api/auth/sign-up/email, com o limite por IP e
 * a conferência de origem dele), mas a conta nasce no plano grátis: ali o teste do Pro pede o cartão
 * antes, no Checkout do Asaas. O teste antigo sem cartão (TRIAL_DAYS, da fábrica) vale para toda conta
 * nova e continua na versão em inglês, que ainda não tem cobrança; aqui ele é desfeito logo que a
 * conta nasce. Sem a cobrança BR ligada, o teste antigo fica.
 */
export async function POST(req: Request) {
  const base = process.env.BETTER_AUTH_URL ?? new URL(req.url).origin;
  const headers = new Headers(req.headers);
  headers.delete("content-length");
  const resposta = await auth.handler(
    new Request(new URL("/api/auth/sign-up/email", base), { method: "POST", headers, body: await req.text() }),
  );
  if (!resposta.ok || !provedorAtivo("pt")) return resposta;
  try {
    const { user } = (await resposta.clone().json()) as { user?: { id?: string } };
    if (user?.id) {
      const e = schema.entitlement;
      // Só o teste do cadastro: nunca uma linha que já teve pagamento.
      await db().delete(e).where(and(eq(e.userId, user.id), eq(e.status, "trial"), isNull(e.currentPeriodEnd)));
    }
  } catch (erro) {
    // A conta já existe e a pessoa entra do mesmo jeito; ela só fica com o teste antigo.
    console.error("[conta] cadastro BR: teste sem cartão não foi desfeito", erro instanceof Error ? erro.message : erro);
  }
  return resposta;
}
