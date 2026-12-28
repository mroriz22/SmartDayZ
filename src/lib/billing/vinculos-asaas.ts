import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { VinculosAsaas } from "./provedores/asaas";

/*
 * O que o Asaas não devolve sozinho, guardado em billing_event (sem tabela nova):
 *   asaas:vinculo:checkout:<checkoutId>     Checkout aberto por esta conta  (type VINCULO_CHECKOUT)
 *   asaas:vinculo:assinatura:<assinaturaId> assinatura desta conta          (type VINCULO_ASSINATURA)
 * O prefixo "asaas:vinculo:" não se confunde com as marcas de cobrança (asaas:pago:, asaas:folga:...).
 */

const CHECKOUT = "asaas:vinculo:checkout:";
const ASSINATURA = "asaas:vinculo:assinatura:";

async function ler(id: string) {
  return db().query.billingEvent.findFirst({ where: eq(schema.billingEvent.id, id) });
}

export const vinculosAsaas: VinculosAsaas = {
  async guardarCheckout(checkoutId, dados) {
    await db()
      .insert(schema.billingEvent)
      .values({
        id: `${CHECKOUT}${checkoutId}`,
        userId: dados.userId,
        type: "VINCULO_CHECKOUT",
        payload: { diasDeTeste: dados.diasDeTeste, primeiroVencimento: dados.primeiroVencimento },
      })
      .onConflictDoNothing();
  },
  async acharCheckout(checkoutId) {
    const linha = await ler(`${CHECKOUT}${checkoutId}`);
    if (!linha?.userId) return null;
    const p = (linha.payload ?? {}) as { diasDeTeste?: number; primeiroVencimento?: string };
    return { userId: linha.userId, diasDeTeste: Number(p.diasDeTeste) || 0, primeiroVencimento: p.primeiroVencimento ?? "" };
  },
  async guardarAssinatura(assinaturaId, userId) {
    await db()
      .insert(schema.billingEvent)
      .values({ id: `${ASSINATURA}${assinaturaId}`, userId, type: "VINCULO_ASSINATURA", payload: { assinaturaId } })
      .onConflictDoNothing();
  },
  async acharAssinatura(assinaturaId) {
    return (await ler(`${ASSINATURA}${assinaturaId}`))?.userId ?? null;
  },
};
