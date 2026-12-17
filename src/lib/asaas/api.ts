/**
 * Chamadas à API do Asaas (https://docs.asaas.com) para o Pro do SmartDayZ. O Asaas é a única
 * forma de cobrança do app.
 *
 * Variáveis:
 * - ASAAS_API_KEY: chave da API. Começa com "$aact_prod_" na produção; qualquer outra vai
 *   para o sandbox.
 * - ASAAS_WEBHOOK_TOKEN: token que o roteador de avisos manda no cabeçalho asaas-access-token.
 * - ASAAS_API_URL: opcional, troca o endereço (teste com um Asaas de mentira).
 *
 * Sem a chave e o token, a agenda mostra que o pagamento está sendo configurado e nada é cobrado.
 * A chave nunca vai para o log nem para a resposta.
 */

const PRODUCAO = "https://api.asaas.com/v3";
const SANDBOX = "https://api-sandbox.asaas.com/v3";
const ESPERA_MS = 15_000;
const BARRA_NO_FIM = /\/$/;
const NAO_DIGITO = /\D/g;

export class AsaasIndisponivel extends Error {}

export class AsaasRecusou extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * O Pro só é cobrado com a chave da API e o token dos avisos. Sem os dois, não há cobrança:
 * sem o token ninguém libera o acesso depois de pagar.
 */
export function asaasConfigurado(): boolean {
  return Boolean(process.env.ASAAS_API_KEY?.trim()) && Boolean(process.env.ASAAS_WEBHOOK_TOKEN?.trim());
}

function chave(): string {
  const valor = process.env.ASAAS_API_KEY?.trim();
  if (!valor) {
    throw new AsaasIndisponivel("ASAAS_API_KEY não configurada no servidor");
  }
  return valor;
}

export function asaasBase(): string {
  const direto = process.env.ASAAS_API_URL?.trim();
  if (direto) return direto.replace(BARRA_NO_FIM, "");
  return process.env.ASAAS_API_KEY?.trim().startsWith("$aact_prod_") ? PRODUCAO : SANDBOX;
}

type ErroDoAsaas = { errors?: { code?: string; description?: string }[] };

export async function asaas<T>(
  caminho: string,
  opcoes: { metodo?: "GET" | "POST" | "PUT" | "DELETE"; corpo?: unknown } = {},
): Promise<T> {
  const metodo = opcoes.metodo ?? "GET";
  let res: Response;
  try {
    res = await fetch(`${asaasBase()}${caminho}`, {
      method: metodo,
      headers: {
        // biome-ignore lint/style/useNamingConvention: nome do cabeçalho do Asaas
        access_token: chave(),
        "content-type": "application/json",
        "user-agent": "SmartDayZ/1.0",
      },
      body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
  } catch (error) {
    if (error instanceof AsaasIndisponivel) throw error;
    throw new AsaasIndisponivel(
      `Asaas não respondeu em ${metodo} ${caminho}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const json = (await res.json().catch(() => ({}))) as T & ErroDoAsaas;
  if (!res.ok) {
    const motivo = json.errors
      ?.map((e) => e.description ?? e.code)
      .filter(Boolean)
      .join("; ");
    throw new AsaasRecusou(
      `Asaas respondeu ${res.status} em ${metodo} ${caminho}${motivo ? `: ${motivo}` : ""}`,
      res.status,
    );
  }
  return json;
}

/** Tudo em centavos inteiros dentro do app; o Asaas recebe reais. */
export function reais(centavos: number): number {
  return Math.round(centavos) / 100;
}

/** "AAAA-MM-DD" do dia em Brasília, o formato das datas do Asaas. */
export function diaEmBrasilia(data: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(data);
}

export function soDigitos(texto: string | null | undefined): string {
  return (texto ?? "").replace(NAO_DIGITO, "");
}

// ---------------------------------------------------------------- clientes

type ClienteAsaas = { id: string; email?: string | null; name?: string };

/**
 * O cliente do Asaas para esse CPF: reaproveita o que já existe ou cria. Os avisos do
 * próprio Asaas ficam desligados: quem avisa é o SmartDayZ.
 */
export async function garantirCliente(dados: {
  nome: string;
  cpf: string;
  email: string;
  referencia: string;
}): Promise<string> {
  const cpf = soDigitos(dados.cpf);
  const busca = await asaas<{ data?: ClienteAsaas[] }>(`/customers?cpfCnpj=${cpf}&limit=10`);
  const mesmoEmail = busca.data?.find((c) => c.email?.trim().toLowerCase() === dados.email);
  const existente = mesmoEmail ?? busca.data?.[0];
  if (existente?.id) return existente.id;
  const criado = await asaas<ClienteAsaas>("/customers", {
    metodo: "POST",
    corpo: {
      name: dados.nome,
      cpfCnpj: cpf,
      email: dados.email,
      externalReference: dados.referencia,
      notificationDisabled: true,
    },
  });
  return criado.id;
}

// ------------------------------------------------------------- cobranças

export type PagamentoAsaas = {
  id: string;
  customer?: string;
  subscription?: string | null;
  installment?: string | null;
  checkoutSession?: string | null;
  value?: number;
  billingType?: string;
  status?: string;
  externalReference?: string | null;
  dueDate?: string;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
};

export function criarCobrancaPix(args: {
  clienteId: string;
  valorCentavos: number;
  descricao: string;
  referencia: string;
  vencimento: Date;
}): Promise<PagamentoAsaas> {
  return asaas<PagamentoAsaas>("/payments", {
    metodo: "POST",
    corpo: {
      customer: args.clienteId,
      billingType: "PIX",
      value: reais(args.valorCentavos),
      dueDate: diaEmBrasilia(args.vencimento),
      description: args.descricao,
      externalReference: args.referencia,
    },
  });
}

export type PixAsaas = { encodedImage?: string; payload?: string; expirationDate?: string };

export function pixDaCobranca(id: string) {
  return asaas<PixAsaas>(`/payments/${encodeURIComponent(id)}/pixQrCode`);
}

/** A cobrança, com a página (fatura) do Asaas onde a pessoa paga de novo com outro cartão. */
export function consultarPagamento(id: string) {
  return asaas<PagamentoAsaas & { invoiceUrl?: string | null }>(`/payments/${encodeURIComponent(id)}`);
}

// ------------------------------------------------- assinatura e checkout

export type AssinaturaAsaas = {
  id: string;
  customer?: string;
  status?: string;
  value?: number;
  cycle?: string;
  externalReference?: string | null;
  deleted?: boolean;
};

export function consultarAssinatura(id: string) {
  return asaas<AssinaturaAsaas>(`/subscriptions/${encodeURIComponent(id)}`);
}

/**
 * Cancela a assinatura no Asaas: nenhuma cobrança nova é gerada; as pagas ficam.
 * Devolve null quando deu certo ou a mensagem de por que não deu.
 */
export async function cancelarAssinaturaNoAsaas(id: string): Promise<string | null> {
  try {
    await asaas(`/subscriptions/${encodeURIComponent(id)}`, { metodo: "DELETE" });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

export type CheckoutAsaas = { id: string; link?: string; status?: string };

/**
 * Página de pagamento no cartão hospedada pelo Asaas: o número do cartão nunca passa
 * pelo SmartDayZ. Mensal vira assinatura (o Asaas cobra sozinho todo mês).
 */
export function criarCheckoutNoCartao(args: {
  referencia: string;
  nomeDoItem: string;
  descricao: string;
  valorCentavos: number;
  voltar: { pago: string; desistiu: string; expirou: string };
  agora: Date;
}): Promise<CheckoutAsaas> {
  return asaas<CheckoutAsaas>("/checkouts", {
    metodo: "POST",
    corpo: {
      billingTypes: ["CREDIT_CARD"],
      chargeTypes: ["RECURRENT"],
      minutesToExpire: 60,
      externalReference: args.referencia,
      callback: {
        successUrl: args.voltar.pago,
        cancelUrl: args.voltar.desistiu,
        expiredUrl: args.voltar.expirou,
      },
      items: [
        {
          name: args.nomeDoItem.slice(0, 30),
          description: args.descricao.slice(0, 150),
          quantity: 1,
          value: reais(args.valorCentavos),
        },
      ],
      subscription: { cycle: "MONTHLY", nextDueDate: diaEmBrasilia(args.agora) },
    },
  });
}
