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
 *
 * Teste grátis com cartão (pedido da Wanessa em 17/12/2026: "7 dias grátis, mas precisa passar o
 * cartão antes"): o Pro começa com o teste e o cartão já cadastrado no provedor.
 * - o começo do teste (fatura de 0 ao assinar) libera o Pro até o fim do teste e NÃO é venda;
 * - a venda é a primeira cobrança paga de verdade da assinatura (no fim do teste, a do 8º dia);
 * - o provedor avisa uns dias antes do fim do teste e a pessoa recebe um e-mail, salvo se cancelou;
 * - cancelar no teste: o provedor não cobra nada e o Pro vale até o fim do teste;
 * - cada pessoa tem um teste só (quem já teve teste ou assinatura assina sem teste).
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
      /** Começo do teste grátis (fatura de 0 ao assinar com teste): libera até o fim do teste, sem venda. */
      teste?: boolean;
    })
  | (Base & { tipo: "recusado"; pagamentoId: string; assinaturaId?: string | null })
  | (Base & { tipo: "estornado"; pagamentoId: string })
  | (Base & { tipo: "assinatura_encerrada"; assinaturaId: string })
  | (Base & {
      tipo: "teste_acabando";
      assinaturaId: string;
      /** Quando o teste acaba e vem a primeira cobrança. */
      fimDoTeste: Date;
      valorCentavos?: number | null;
      moeda?: string | null;
      /** A pessoa já cancelou: não vai haver cobrança, então não há o que avisar. */
      renovacaoCancelada?: boolean;
    });

export type Acao =
  | {
      tipo: "liberar";
      userId: string;
      ate: Date;
      pagamentoId: string;
      assinaturaId: string | null;
      /** Começo do teste grátis (sem cobrança): manda o e-mail de boas-vindas ao teste. */
      teste: boolean;
      /** Primeira cobrança paga de verdade da assinatura: e-mail de Pro, Meta e painel. */
      venda: boolean;
      /** Esta venda é a cobrança do fim do teste (o e-mail fala do teste que virou Pro). */
      depoisDoTeste: boolean;
      valorCentavos: number | null;
      moeda: string | null;
    }
  | { tipo: "folga"; userId: string; ate: Date; pagamentoId: string }
  | { tipo: "cortar"; userId: string }
  | { tipo: "renovacao_encerrada"; userId: string; assinaturaId: string }
  | {
      tipo: "avisar_fim_do_teste";
      userId: string;
      assinaturaId: string;
      fimDoTeste: Date;
      valorCentavos: number | null;
      moeda: string | null;
    }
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
  /** A assinatura do aviso já teve cobrança paga de verdade antes (o começo do teste não conta). */
  assinaturaJaPagou?: boolean;
  /** A assinatura do aviso começou com teste grátis. */
  assinaturaTeveTeste?: boolean;
};

/**
 * Dias de teste que o próximo Checkout oferece. Cada pessoa tem um teste só: quem já teve teste
 * (com cartão ou o antigo, sem cartão, do cadastro) ou já assinou assina sem teste.
 */
export function diasDeTesteParaAssinar(dias: number, historico: { jaTeveTeste: boolean; jaAssinou: boolean }): number {
  const n = Number.isFinite(dias) ? Math.max(0, Math.floor(dias)) : 0;
  return historico.jaTeveTeste || historico.jaAssinou ? 0 : n;
}

/** BILLING_TRIAL_DAYS (padrão 7). 0 desliga o teste: o Checkout cobra na hora. */
export function diasDeTesteDoAmbiente(env: Record<string, string | undefined>): number {
  const bruto = env.BILLING_TRIAL_DAYS?.trim();
  if (!bruto) return 7;
  const n = Number(bruto);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 7;
}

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
      const teste = Boolean(evento.teste);
      const assinatura = evento.assinaturaId ?? null;
      const venda = !teste && Boolean(assinatura) && !s.assinaturaJaPagou;
      return [
        {
          tipo: "liberar",
          userId: evento.userId,
          ate: fimDepoisDoPagamento(evento, s),
          pagamentoId: evento.pagamentoId,
          assinaturaId: assinatura,
          teste,
          venda,
          depoisDoTeste: venda && Boolean(s.assinaturaTeveTeste),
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
    case "teste_acabando":
      if (evento.renovacaoCancelada) return [{ tipo: "ignorar", motivo: "teste cancelado: não vai haver cobrança" }];
      return [
        {
          tipo: "avisar_fim_do_teste",
          userId: evento.userId,
          assinaturaId: evento.assinaturaId,
          fimDoTeste: evento.fimDoTeste,
          valorCentavos: evento.valorCentavos ?? null,
          moeda: evento.moeda ?? null,
        },
      ];
  }
}
