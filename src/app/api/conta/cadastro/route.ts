import { and, eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db, schema } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Cadastro das duas versões. É o mesmo cadastro do login (/api/auth/sign-up/email, com o limite por IP
 * e a conferência de origem dele), mas a conta nasce no plano grátis, sem o teste antigo sem cartão
 * (TRIAL_DAYS, da fábrica), que é desfeito logo que a conta nasce. Vale um teste por pessoa: na versão
 * BR ele pede o cartão antes, no Checkout do Asaas; em inglês o SmartDayZ é grátis por enquanto, e quem
 * gastasse o teste agora não teria o do cartão quando a cobrança em dólar abrir. Conta antiga não muda.
 */
export async function POST(req: Request) {
  const base = process.env.BETTER_AUTH_URL ?? new URL(req.url).origin;
  const headers = new Headers(req.headers);
  headers.delete("content-length");
  const resposta = await auth.handler(
    new Request(new URL("/api/auth/sign-up/email", base), { method: "POST", headers, body: await req.text() }),
  );
  if (!resposta.ok) return resposta;
  try {
    const { user } = (await resposta.clone().json()) as { user?: { id?: string } };
    if (user?.id) {
      const e = schema.entitlement;
      // Só o teste do cadastro: nunca uma linha que já teve pagamento.
      await db().delete(e).where(and(eq(e.userId, user.id), eq(e.status, "trial"), isNull(e.currentPeriodEnd)));
    }
  } catch (erro) {
    // A conta já existe e a pessoa entra do mesmo jeito; ela só fica com o teste antigo.
    console.error("[conta] cadastro: teste sem cartão não foi desfeito", erro instanceof Error ? erro.message : erro);
  }
  return resposta;
}
