/**
 * Núcleo da cobrança do Pro, igual para qualquer provedor (Stripe, Paddle, ...).
 *
 * Cada provedor traduz o aviso dele para um `EventoDeCobranca`; daqui para a frente ninguém
 * sabe de qual provedor veio. Sem banco e sem rede: recebe a situação atual da conta e devolve
 * o que fazer, para dar para testar com `node --test` (por isso nada de `@/` aqui).
 *
 * Regras (as mesmas combinadas para a recorrência no cartão, 17/12/2026):
 * - cobrança paga libera o Pro até o fim do período pago (ou +31 dias, se o provedor não disser);
 * - cobrança da assinatura recusada dá DIAS_DE_FOLGA de folga e a conta mostra como trocar o cartão;
 *   se ninguém pagar, o acesso cai sozinho quando a folga acaba (resolveAccess da fábrica);
 * - estorno corta na hora;
 * - assinatura encerrada (cancelada pela pessoa ou pelo provedor) não corta: vale o que já foi pago;
 * - aviso repetido não conta duas vezes (marcas por evento e por cobrança).
 */

export const DIAS_DO_PERIODO = 31;
export const DIAS_DE_FOLGA = 3;
const DIA_MS = 86_400_000;

type Base = { eventoId: string; userId: string };

export type EventoDeCobranca =
  | (Base & {
      tipo: "pago";
      pagamentoId: string;
      /** Assinatura que gerou a cobrança (renovação automática). Sem ela, é cobrança avulsa. */
      assinaturaId?: string | null;
      /** Fim do período pago, quando o provedor informa. */
      fimDoPeriodo?: Date | null;
      valorCentavos?: number | null;
      /** Código ISO da moeda (USD). */
      moeda?: string | null;
      /** Primeira cobrança da assinatura: conta como venda (e-mail, Meta, painel). */
      primeiraCobranca?: boolean;
    })
  | (Base & { tipo: "recusado"; pagamentoId: string; assinaturaId?: string | null })
  | (Base & { tipo: "estornado"; pagamentoId: string })
  | (Base & { tipo: "assinatura_encerrada"; assinaturaId: string });

export type Acao =
  | {
      tipo: "liberar";
      userId: string;
      ate: Date;
      pagamentoId: string;
      assinaturaId: string | null;
      venda: boolean;
      valorCentavos: number | null;
      moeda: string | null;
    }
  | { tipo: "folga"; userId: string; ate: Date; pagamentoId: string }
  | { tipo: "cortar"; userId: string }
  | { tipo: "renovacao_encerrada"; userId: string; assinaturaId: string }
  | { tipo: "ignorar"; motivo: string };

/** O que o banco diz sobre a conta e a cobrança do aviso, lido antes de decidir. */
export type Situacao = {
  agora: Date;
  /** Fim do acesso pago atual (currentPeriodEnd), se houver. */
  fimAtual: Date | null;
  /** Esta cobrança já liberou o Pro antes (o provedor pode mandar "pago" mais de uma vez). */
  pagamentoJaLiberou: boolean;
  /** Esta cobrança recusada já deu a folga (o provedor tenta de novo e avisa de novo). */
  folgaJaDada: boolean;
};

function maisDias(data: Date, dias: number): Date {
  return new Date(data.getTime() + dias * DIA_MS);
}

function maior(a: Date | null | undefined, b: Date): Date {
  return a && a.getTime() > b.getTime() ? a : b;
}

/** Até quando o Pro vale depois de uma cobrança paga. */
export function fimDepoisDoPagamento(evento: { fimDoPeriodo?: Date | null }, s: Situacao): Date {
  if (evento.fimDoPeriodo) return maior(s.fimAtual, evento.fimDoPeriodo);
  return maisDias(maior(s.fimAtual, s.agora), DIAS_DO_PERIODO);
}

/** Até quando o Pro vale depois de uma renovação recusada. */
export function fimDaFolga(s: Situacao): Date {
  return maisDias(s.fimAtual ?? s.agora, DIAS_DE_FOLGA);
}

export function decidir(evento: EventoDeCobranca, s: Situacao): Acao[] {
  if (!evento.userId) return [{ tipo: "ignorar", motivo: "aviso sem conta do SmartDayZ" }];

  switch (evento.tipo) {
    case "pago": {
      if (s.pagamentoJaLiberou) return [{ tipo: "ignorar", motivo: "cobrança já liberou o Pro" }];
      return [
        {
          tipo: "liberar",
          userId: evento.userId,
          ate: fimDepoisDoPagamento(evento, s),
          pagamentoId: evento.pagamentoId,
          assinaturaId: evento.assinaturaId ?? null,
          venda: Boolean(evento.primeiraCobranca),
          valorCentavos: evento.valorCentavos ?? null,
          moeda: evento.moeda ?? null,
        },
      ];
    }
    case "recusado": {
      if (!evento.assinaturaId) return [{ tipo: "ignorar", motivo: "cobrança avulsa recusada não muda o acesso" }];
      if (s.pagamentoJaLiberou) return [{ tipo: "ignorar", motivo: "cobrança já tinha sido paga" }];
      if (s.folgaJaDada) return [{ tipo: "ignorar", motivo: "folga já dada para esta cobrança" }];
      return [{ tipo: "folga", userId: evento.userId, ate: fimDaFolga(s), pagamentoId: evento.pagamentoId }];
    }
    case "estornado":
      return [{ tipo: "cortar", userId: evento.userId }];
    case "assinatura_encerrada":
      return [{ tipo: "renovacao_encerrada", userId: evento.userId, assinaturaId: evento.assinaturaId }];
  }
}
