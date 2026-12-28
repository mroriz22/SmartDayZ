import type { Lingua } from "@/lib/lingua";
import { provedorAtivo } from "./ativo";

/**
 * O interruptor da oferta do Pro. A versão BR sempre oferece. A versão em inglês só oferece com um
 * provedor de cobrança ligado (BILLING_PROVIDER e as chaves dele no Coolify): até lá o SmartDayZ em
 * inglês é grátis e nenhuma página fala de Pro, teste ou cobrança (decisão da Wanessa, 24/12/2026).
 * A agenda (public/agenda.html) segue o mesmo interruptor pelo "configurado" de /api/billing/status.
 */
export function ofereceOPro(lingua: Lingua = "en"): boolean {
  return lingua === "pt" || Boolean(provedorAtivo(lingua));
}
