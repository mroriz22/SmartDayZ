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
/** Cobrança recusada ou vencida: o acesso segue por uma folga curta, depois corta. */
export const EVENTOS_DE_RECUSA = new Set(["PAYMENT_OVERDUE", "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED"]);
/** Folga depois de uma cobrança recusada, contada a partir do fim do mês pago. */
export const DIAS_DE_FOLGA = 3;
const DIA_MS = 86_400_000;

/** Até quando vai o acesso depois de uma recusa: a folga vale a partir do fim atual (ou de agora). */
export function fimDaFolga(fimAtual: Date | null | undefined, agora: Date): Date {
  const base = fimAtual ?? agora;
  return new Date(base.getTime() + DIAS_DE_FOLGA * DIA_MS);
}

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
  | { tipo: "liberar"; userId: string; eventoId: string; pagamentoId?: string; venda: boolean; recorrente?: boolean }
  | { tipo: "atrasar"; userId: string; eventoId: string; pagamentoId: string }
  | { tipo: "cortar"; userId: string }
  | { tipo: "cortar_se_vencido"; userId: string }
  | { tipo: "guardar_assinatura"; userId: string; eventoId: string; assinaturaId: string; pagamentoId?: string }
  | { tipo: "ignorar"; motivo: string };

export type DecisaoDeps = {
  /** Referência (smartdayz:<userId>) de uma assinatura, quando o aviso não traz. */
  refDaAssinatura: (assinaturaId: string) => Promise<string | null>;
  /** Essa cobrança da assinatura já liberou o acesso? (confirmação e recebimento são o mesmo pagamento). */
  pagamentoJaLiberou?: (pagamentoId: string) => Promise<boolean>;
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

  if (EVENTOS_DE_RECUSA.has(tipo) && pagamento) {
    if (!pagamento.subscription) {
      return [{ tipo: "ignorar", motivo: "cobrança avulsa recusada não muda o acesso" }];
    }
    const userId = usuarioDaRef(await refDaVez());
    if (!userId) return [{ tipo: "ignorar", motivo: "cobrança recusada sem a referência do SmartDayZ" }];
    return [{ tipo: "atrasar", userId, eventoId, pagamentoId: pagamento.id }];
  }

  if (EVENTOS_DE_PAGAMENTO.has(tipo) && pagamento) {
    // Confirmação e recebimento da mesma cobrança do cartão: só o primeiro libera. Uma cobrança
    // recusada que é paga depois (troca de cartão) também libera, pelo mesmo caminho.
    if (pagamento.subscription && (await (deps.pagamentoJaLiberou?.(pagamento.id) ?? false))) {
      return [{ tipo: "ignorar", motivo: "cobrança já liberou o acesso (confirmação ou recebimento)" }];
    }
    if ((pagamento.value ?? 0) * 100 < PRO_VALOR_CENTAVOS) {
      return [{ tipo: "ignorar", motivo: "valor menor que o do Pro" }];
    }
    const userId = usuarioDaRef(await refDaVez());
    if (!userId) return [{ tipo: "ignorar", motivo: "pagamento sem a referência do SmartDayZ" }];
    const acoes: Acao[] = [
      {
        tipo: "liberar",
        userId,
        eventoId,
        pagamentoId: pagamento.id,
        venda: !pagamento.subscription,
        ...(pagamento.subscription ? { recorrente: true } : {}),
      },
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
