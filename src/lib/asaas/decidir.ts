/**
 * Traduz os avisos do Asaas do Pro do SmartDayZ em ações. Sem dependências de banco ou
 * de Next: o que precisa de rede entra por parâmetro (refDaAssinatura). Testado em
 * scripts/teste-asaas.
 */

/** Preço do Pro (R$ 14,90/mês), em centavos. */
export const PRO_VALOR_CENTAVOS = 1490;
/** Um Pix (ou um mês pago no cartão) libera 31 dias: o mês seguinte nunca fica sem acesso. */
export const DIAS_DE_PRO = 31;
const PREFIXO_REF = "smartdayz:";
export const EVENTOS_DE_PAGAMENTO = new Set(["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED"]);
/** Eventos de assinatura que encerram a renovação no cartão. */
export const RENOVACAO_ENCERRADA = new Set([
  "SUBSCRIPTION_DELETED",
  "SUBSCRIPTION_INACTIVATED",
  "CANCELADO_PELO_CLIENTE",
]);

export type EventoAsaas = {
  id?: string;
  event?: string;
  payment?: {
    id: string;
    subscription?: string | null;
    value?: number;
    externalReference?: string | null;
  };
  subscription?: { id: string; externalReference?: string | null };
  checkout?: { id?: string; externalReference?: string | null; status?: string };
};

export function refDoUsuario(userId: string): string {
  return `${PREFIXO_REF}${userId}`;
}

export function usuarioDaRef(ref: string | null | undefined): string | null {
  if (!ref?.startsWith(PREFIXO_REF)) return null;
  const id = ref.slice(PREFIXO_REF.length).trim();
  return id ? id : null;
}

export type Acao =
  | { tipo: "liberar"; userId: string; eventoId: string; pagamentoId?: string; venda: boolean }
  | { tipo: "cortar"; userId: string }
  | { tipo: "cortar_se_vencido"; userId: string }
  | { tipo: "guardar_assinatura"; userId: string; eventoId: string; assinaturaId: string; pagamentoId?: string }
  | { tipo: "ignorar"; motivo: string };

export type DecisaoDeps = {
  /** Referência (smartdayz:<userId>) de uma assinatura, quando o aviso não traz. */
  refDaAssinatura: (assinaturaId: string) => Promise<string | null>;
};

/**
 * Cartão: o aviso de confirmação libera; o de recebimento, 32 dias depois, é do mesmo
 * pagamento e não conta de novo. Pix: o recebimento libera. Estorno e assinatura
 * recusada cortam; cancelamento pedido pela pessoa só corta quando o mês pago acaba.
 */
export async function decidirAviso(evento: EventoAsaas, deps: DecisaoDeps): Promise<Acao[]> {
  const tipo = evento.event ?? "";
  const pagamento = evento.payment;
  const assinaturaId = pagamento?.subscription ?? evento.subscription?.id ?? null;
  const eventoId =
    evento.id ?? `${tipo}:${pagamento?.id ?? evento.subscription?.id ?? evento.checkout?.id ?? "?"}`;

  const direta =
    pagamento?.externalReference ??
    evento.subscription?.externalReference ??
    evento.checkout?.externalReference ??
    null;
  // A conta do Asaas é uma só para os SaaS da Lab2AppZ: aviso de outro app passa por aqui
  // e é ignorado (200), sem nenhuma consulta.
  if (direta && !direta.startsWith(PREFIXO_REF)) {
    return [{ tipo: "ignorar", motivo: "cobrança de outro app da mesma conta do Asaas" }];
  }

  const refDaVez = async (): Promise<string | null> => {
    if (direta) return direta;
    if (assinaturaId) return deps.refDaAssinatura(assinaturaId);
    return null;
  };

  if (EVENTOS_DE_PAGAMENTO.has(tipo) && pagamento) {
    if (pagamento.subscription && tipo === "PAYMENT_RECEIVED") {
      return [{ tipo: "ignorar", motivo: "recebimento de cobrança do cartão: a confirmação já liberou" }];
    }
    if ((pagamento.value ?? 0) * 100 < PRO_VALOR_CENTAVOS) {
      return [{ tipo: "ignorar", motivo: "valor menor que o do Pro" }];
    }
    const userId = usuarioDaRef(await refDaVez());
    if (!userId) return [{ tipo: "ignorar", motivo: "pagamento sem a referência do SmartDayZ" }];
    const acoes: Acao[] = [
      { tipo: "liberar", userId, eventoId, pagamentoId: pagamento.id, venda: !pagamento.subscription },
    ];
    if (assinaturaId) {
      acoes.push({ tipo: "guardar_assinatura", userId, eventoId, assinaturaId, pagamentoId: pagamento.id });
    }
    return acoes;
  }

  if (tipo === "CHECKOUT_PAID") {
    const userId = usuarioDaRef(evento.checkout?.externalReference ?? null);
    if (!userId) return [{ tipo: "ignorar", motivo: "checkout sem a referência do SmartDayZ" }];
    return [{ tipo: "liberar", userId, eventoId, venda: true }];
  }

  if (tipo === "PAYMENT_REFUNDED" || tipo === "SUBSCRIPTION_INACTIVATED") {
    const userId = usuarioDaRef(await refDaVez());
    if (!userId) return [{ tipo: "ignorar", motivo: `${tipo} sem a referência do SmartDayZ` }];
    return [{ tipo: "cortar", userId }];
  }

  if (tipo === "SUBSCRIPTION_DELETED") {
    const userId = usuarioDaRef(await refDaVez());
    if (!userId) return [{ tipo: "ignorar", motivo: "cancelamento sem a referência do SmartDayZ" }];
    return [{ tipo: "cortar_se_vencido", userId }];
  }

  return [{ tipo: "ignorar", motivo: `aviso ${tipo || "sem tipo"} não muda o acesso` }];
}
