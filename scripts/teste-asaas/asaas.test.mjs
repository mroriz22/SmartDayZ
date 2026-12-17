// Testes do Pro pelo Asaas (sem banco e sem rede de verdade).
// Rodar: node --test scripts/teste-asaas/asaas.test.mjs
// O Asaas de mentira é um servidor local que responde às rotas que o código usa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

const decidir = await import("../../src/lib/asaas/decidir.ts");
const api = await import("../../src/lib/asaas/api.ts");

const semAssinatura = { refDaAssinatura: async () => null };

test("referência do SmartDayZ vai e volta", () => {
  const ref = decidir.refDoUsuario("abc123");
  assert.equal(ref, "smartdayz:abc123");
  assert.equal(decidir.usuarioDaRef(ref), "abc123");
  assert.equal(decidir.usuarioDaRef("outra:abc"), null);
  assert.equal(decidir.usuarioDaRef(null), null);
});

test("Pix recebido libera o Pro e conta como venda", async () => {
  const acoes = await decidir.decidirAviso(
    { id: "evt_1", event: "PAYMENT_RECEIVED", payment: { id: "pay_1", value: 14.9, externalReference: "smartdayz:u1", subscription: null } },
    semAssinatura,
  );
  assert.deepEqual(acoes, [{ tipo: "liberar", userId: "u1", eventoId: "evt_1", pagamentoId: "pay_1", venda: true }]);
});

test("cartão: confirmação libera e guarda a assinatura; recebimento depois não conta de novo", async () => {
  const confirmado = await decidir.decidirAviso(
    {
      id: "evt_2",
      event: "PAYMENT_CONFIRMED",
      payment: { id: "pay_2", value: 14.9, externalReference: "smartdayz:u2", subscription: "sub_ABC" },
    },
    semAssinatura,
  );
  assert.equal(confirmado[0].tipo, "liberar");
  assert.equal(confirmado[0].venda, false, "renovação de assinatura não é venda nova");
  assert.equal(confirmado[1].tipo, "guardar_assinatura");
  assert.equal(confirmado[1].assinaturaId, "sub_ABC");

  const recebido = await decidir.decidirAviso(
    {
      id: "evt_3",
      event: "PAYMENT_RECEIVED",
      payment: { id: "pay_2", value: 14.9, externalReference: "smartdayz:u2", subscription: "sub_ABC" },
    },
    { ...semAssinatura, pagamentoJaLiberou: async () => true },
  );
  assert.deepEqual(recebido, [
    { tipo: "ignorar", motivo: "cobrança já liberou o acesso (confirmação ou recebimento)" },
  ]);
});

test("valor abaixo do Pro não libera", async () => {
  const acoes = await decidir.decidirAviso(
    { id: "evt_4", event: "PAYMENT_RECEIVED", payment: { id: "pay_4", value: 1, externalReference: "smartdayz:u4" } },
    semAssinatura,
  );
  assert.equal(acoes[0].tipo, "ignorar");
});

test("sem referência no pagamento, acha pela assinatura no Asaas", async () => {
  const consultas = [];
  const acoes = await decidir.decidirAviso(
    { id: "evt_5", event: "PAYMENT_CONFIRMED", payment: { id: "pay_5", value: 14.9, subscription: "sub_XYZ" } },
    {
      refDaAssinatura: async (id) => {
        consultas.push(id);
        return "smartdayz:u5";
      },
    },
  );
  assert.deepEqual(consultas, ["sub_XYZ"]);
  assert.equal(acoes[0].userId, "u5");
});

test("sem nenhuma referência não mexe em ninguém", async () => {
  const acoes = await decidir.decidirAviso(
    { id: "evt_6", event: "PAYMENT_RECEIVED", payment: { id: "pay_6", value: 14.9 } },
    semAssinatura,
  );
  assert.equal(acoes[0].tipo, "ignorar");
});

test("checkout pago libera (venda) pela referência do checkout", async () => {
  const acoes = await decidir.decidirAviso(
    { id: "evt_7", event: "CHECKOUT_PAID", checkout: { id: "chk_1", externalReference: "smartdayz:u7" } },
    semAssinatura,
  );
  assert.deepEqual(acoes, [{ tipo: "liberar", userId: "u7", eventoId: "evt_7", venda: true }]);
});

test("estorno e assinatura inativada cortam na hora", async () => {
  const estorno = await decidir.decidirAviso(
    { id: "evt_8", event: "PAYMENT_REFUNDED", payment: { id: "pay_8", value: 14.9, externalReference: "smartdayz:u8" } },
    semAssinatura,
  );
  assert.deepEqual(estorno, [{ tipo: "cortar", userId: "u8" }]);
  const inativada = await decidir.decidirAviso(
    { id: "evt_9", event: "SUBSCRIPTION_INACTIVATED", subscription: { id: "sub_9", externalReference: "smartdayz:u9" } },
    semAssinatura,
  );
  assert.deepEqual(inativada, [{ tipo: "cortar", userId: "u9" }]);
});

test("cancelamento pedido pela pessoa só corta quando o mês pago acaba", async () => {
  const acoes = await decidir.decidirAviso(
    { id: "evt_10", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_10", externalReference: "smartdayz:u10" } },
    semAssinatura,
  );
  assert.deepEqual(acoes, [{ tipo: "cortar_se_vencido", userId: "u10" }]);
});

test("cobrança de outro app da mesma conta do Asaas é ignorada, sem consultar nada", async () => {
  const semConsulta = {
    refDaAssinatura: async () => {
      throw new Error("não devia consultar");
    },
  };
  const outroPix = await decidir.decidirAviso(
    { id: "evt_o1", event: "PAYMENT_RECEIVED", payment: { id: "pay_o1", value: 14.9, externalReference: "ikesu:u9" } },
    semConsulta,
  );
  assert.deepEqual(outroPix, [{ tipo: "ignorar", motivo: "cobrança de outro app da mesma conta do Asaas" }]);
  const outraAssinatura = await decidir.decidirAviso(
    { id: "evt_o2", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_o2", externalReference: "guipa:u3" } },
    semConsulta,
  );
  assert.equal(outraAssinatura[0].tipo, "ignorar");
});

test("aviso que não muda acesso vira ignorado", async () => {
  const acoes = await decidir.decidirAviso({ id: "evt_11", event: "PAYMENT_CREATED", payment: { id: "pay_11" } }, semAssinatura);
  assert.equal(acoes[0].tipo, "ignorar");
});

// ------------------------------------- recorrência no cartão (cenários com o Asaas simulado)
// O banco marca as cobranças já liberadas; aqui um conjunto faz esse papel.
const liberados = new Set();
const comMarca = { ...semAssinatura, pagamentoJaLiberou: async (id) => liberados.has(id) };

test("cenário 1, primeira cobrança: checkout pago conta a venda; a primeira parcela confirmada só renova", async () => {
  const checkout = await decidir.decidirAviso(
    { id: "evt_p1", event: "CHECKOUT_PAID", checkout: { id: "chk_1", externalReference: "smartdayz:u20" } },
    comMarca,
  );
  assert.equal(checkout[0].venda, true);
  const primeira = await decidir.decidirAviso(
    {
      id: "evt_p2",
      event: "PAYMENT_CONFIRMED",
      payment: { id: "pay_p1", value: 14.9, externalReference: "smartdayz:u20", subscription: "sub_NOVA" },
    },
    comMarca,
  );
  assert.equal(primeira[0].tipo, "liberar");
  assert.equal(primeira[0].recorrente, true);
  assert.equal(primeira[0].venda, false, "a venda já foi contada pelo checkout");
  assert.equal(primeira[1].assinaturaId, "sub_NOVA");
});

test("cenário 2, renovação paga: a cobrança nova da mesma assinatura libera de novo, sem venda", async () => {
  const renovacao = await decidir.decidirAviso(
    {
      id: "evt_r1",
      event: "PAYMENT_CONFIRMED",
      payment: { id: "pay_r1", value: 14.9, externalReference: "smartdayz:u21", subscription: "sub_ABC" },
    },
    comMarca,
  );
  assert.deepEqual(renovacao[0], {
    tipo: "liberar",
    userId: "u21",
    eventoId: "evt_r1",
    pagamentoId: "pay_r1",
    venda: false,
    recorrente: true,
  });
});

test("cenário 3, renovação recusada: vira atraso da cobrança (cartão recusado na captura também)", async () => {
  const vencida = await decidir.decidirAviso(
    {
      id: "evt_f1",
      event: "PAYMENT_OVERDUE",
      payment: { id: "pay_f1", value: 14.9, externalReference: "smartdayz:u22", subscription: "sub_ABC" },
    },
    comMarca,
  );
  assert.deepEqual(vencida, [{ tipo: "atrasar", userId: "u22", eventoId: "evt_f1", pagamentoId: "pay_f1" }]);
  const recusada = await decidir.decidirAviso(
    {
      id: "evt_f2",
      event: "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED",
      payment: { id: "pay_f2", value: 14.9, externalReference: "smartdayz:u22", subscription: "sub_ABC" },
    },
    comMarca,
  );
  assert.equal(recusada[0].tipo, "atrasar");
});

test("cobrança avulsa (Pix) vencida não muda o acesso", async () => {
  const pix = await decidir.decidirAviso(
    { id: "evt_f3", event: "PAYMENT_OVERDUE", payment: { id: "pay_f3", value: 14.9, externalReference: "smartdayz:u23" } },
    comMarca,
  );
  assert.equal(pix[0].tipo, "ignorar");
});

test("cenário 4, troca de cartão: a recusada paga depois libera; o recebimento dela não libera de novo", async () => {
  const recusada = await decidir.decidirAviso(
    {
      id: "evt_t0",
      event: "PAYMENT_OVERDUE",
      payment: { id: "pay_t1", value: 14.9, externalReference: "smartdayz:u24", subscription: "sub_ABC" },
    },
    comMarca,
  );
  assert.equal(recusada[0].tipo, "atrasar");
  const pagaDepois = await decidir.decidirAviso(
    {
      id: "evt_t1",
      event: "PAYMENT_CONFIRMED",
      payment: { id: "pay_t1", value: 14.9, externalReference: "smartdayz:u24", subscription: "sub_ABC" },
    },
    comMarca,
  );
  assert.equal(pagaDepois[0].tipo, "liberar");
  liberados.add("pay_t1"); // o aplicador grava a marca depois de liberar
  const recebimento = await decidir.decidirAviso(
    {
      id: "evt_t2",
      event: "PAYMENT_RECEIVED",
      payment: { id: "pay_t1", value: 14.9, externalReference: "smartdayz:u24", subscription: "sub_ABC" },
    },
    comMarca,
  );
  assert.deepEqual(recebimento, [
    { tipo: "ignorar", motivo: "cobrança já liberou o acesso (confirmação ou recebimento)" },
  ]);
});

test("folga de 3 dias a partir do fim do mês pago; sem período, a partir de agora", () => {
  const fim = new Date("2026-12-20T12:00:00Z");
  assert.equal(decidir.fimDaFolga(fim, new Date("2026-12-19T00:00:00Z")).toISOString(), "2026-12-23T12:00:00.000Z");
  assert.equal(
    decidir.fimDaFolga(null, new Date("2026-12-19T00:00:00Z")).toISOString(),
    "2026-12-22T00:00:00.000Z",
  );
});

test("reais() e centavos: R$ 14,90 sai como 14.9", () => {
  assert.equal(api.reais(1490), 14.9);
  assert.equal(api.reais(1), 0.01);
});

test("data de Brasília no formato do Asaas", () => {
  // 02:30 UTC do dia 18 ainda é dia 17 em São Paulo
  assert.equal(api.diaEmBrasilia(new Date("2026-12-18T02:30:00Z")), "2026-12-17");
});

// ------------------------------------------------ cliente HTTP contra o Asaas de mentira

const clientes = new Map();
const pagamentos = new Map();
const assinaturas = new Map([["sub_ativa", { id: "sub_ativa", status: "ACTIVE" }]]);
const chamadas = [];
let ultimoCorpo = null;

const servidor = createServer((req, res) => {
  let corpo = "";
  req.on("data", (p) => (corpo += p));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    const dados = corpo ? JSON.parse(corpo) : {};
    chamadas.push(`${req.method} ${url.pathname}${url.search}`);
    ultimoCorpo = dados;
    const responder = (status, json) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(json));
    };
    if (req.headers.access_token !== "chave_de_teste") return responder(401, { errors: [{ description: "sem chave" }] });
    const partes = url.pathname.split("/").filter(Boolean); // v3, recurso, id, sub
    const [, recurso, id, sub] = partes;
    if (req.method === "GET" && recurso === "customers" && !id) {
      const cpf = url.searchParams.get("cpfCnpj");
      return responder(200, { data: [...clientes.values()].filter((c) => c.cpfCnpj === cpf) });
    }
    if (req.method === "POST" && recurso === "customers") {
      const c = { id: "cus_novo", ...dados };
      clientes.set(c.id, c);
      return responder(200, c);
    }
    if (req.method === "POST" && recurso === "payments") {
      const p = { id: "pay_novo", status: "PENDING", ...dados };
      pagamentos.set(p.id, p);
      return responder(200, p);
    }
    if (req.method === "GET" && recurso === "payments" && sub === "pixQrCode") {
      return responder(200, { encodedImage: "BASE64", payload: "000201pix", expirationDate: "2026-12-17 23:59:00" });
    }
    if (req.method === "POST" && recurso === "checkouts") {
      return responder(200, { id: "chk_1", link: "https://sandbox.asaas.com/c/abc" });
    }
    if (req.method === "GET" && recurso === "payments" && id && !sub) {
      return responder(200, { id, status: "OVERDUE", invoiceUrl: `https://sandbox.asaas.com/i/${id}` });
    }
    if (req.method === "DELETE" && recurso === "subscriptions") {
      if (!assinaturas.has(id)) return responder(404, { errors: [{ description: "assinatura não encontrada" }] });
      assinaturas.delete(id);
      return responder(200, { deleted: true, id });
    }
    return responder(404, { errors: [{ description: `rota de mentira ${req.method} ${url.pathname}` }] });
  });
});

await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const porta = servidor.address().port;
process.env.ASAAS_API_URL = `http://127.0.0.1:${porta}/v3`;
process.env.ASAAS_API_KEY = "chave_de_teste";

test("chamada ao Asaas manda a chave no cabeçalho access_token", async () => {
  const cliente = await api.garantirCliente({ nome: "Ana", cpf: "123.456.789-09", email: "ana@x.com", referencia: "smartdayz:u1" });
  assert.equal(cliente, "cus_novo");
  assert.equal(ultimoCorpo.cpfCnpj, "12345678909");
  assert.equal(ultimoCorpo.notificationDisabled, true);
});

test("garantirCliente reaproveita quem já existe com o mesmo CPF", async () => {
  const id = await api.garantirCliente({ nome: "Ana", cpf: "12345678909", email: "ana@x.com", referencia: "smartdayz:u1" });
  assert.equal(id, "cus_novo");
});

test("Pix: cobrança com a referência e QR devolvido", async () => {
  const cobranca = await api.criarCobrancaPix({
    clienteId: "cus_novo",
    valorCentavos: 1490,
    descricao: "SmartDayZ Pro (1 mês)",
    referencia: "smartdayz:u1",
    vencimento: new Date("2026-12-17T15:00:00Z"),
  });
  assert.equal(cobranca.id, "pay_novo");
  assert.equal(ultimoCorpo.billingType, "PIX");
  assert.equal(ultimoCorpo.value, 14.9);
  assert.equal(ultimoCorpo.externalReference, "smartdayz:u1");
  const qr = await api.pixDaCobranca(cobranca.id);
  assert.equal(qr.payload, "000201pix");
});

test("cartão: checkout recorrente mensal com o link devolvido", async () => {
  const checkout = await api.criarCheckoutNoCartao({
    referencia: "smartdayz:u1",
    nomeDoItem: "SmartDayZ Pro",
    descricao: "Assinatura mensal",
    valorCentavos: 1490,
    voltar: { pago: "https://smartdayz.com/app?pro=ok", desistiu: "https://smartdayz.com/app", expirou: "https://smartdayz.com/app" },
    agora: new Date("2026-12-17T15:00:00Z"),
  });
  assert.equal(checkout.link, "https://sandbox.asaas.com/c/abc");
  assert.deepEqual(ultimoCorpo.billingTypes, ["CREDIT_CARD"]);
  assert.deepEqual(ultimoCorpo.chargeTypes, ["RECURRENT"]);
  assert.deepEqual(ultimoCorpo.subscription, { cycle: "MONTHLY", nextDueDate: "2026-12-17" });
  assert.equal(ultimoCorpo.externalReference, "smartdayz:u1");
});

test("cancelar assinatura: ok na primeira, mensagem na segunda", async () => {
  assert.equal(await api.cancelarAssinaturaNoAsaas("sub_ativa"), null);
  const erro = await api.cancelarAssinaturaNoAsaas("sub_ativa");
  assert.match(erro, /404/);
});

test("Asaas fora do ar vira AsaasIndisponivel, não falha silenciosa", async () => {
  process.env.ASAAS_API_URL = "http://127.0.0.1:1/v3";
  await assert.rejects(api.pixDaCobranca("pay_x"), api.AsaasIndisponivel);
  process.env.ASAAS_API_URL = `http://127.0.0.1:${porta}/v3`;
});

test("configurado só com a chave e o token dos avisos", () => {
  const guardado = { chave: process.env.ASAAS_API_KEY, token: process.env.ASAAS_WEBHOOK_TOKEN };
  delete process.env.ASAAS_API_KEY;
  delete process.env.ASAAS_WEBHOOK_TOKEN;
  assert.equal(api.asaasConfigurado(), false);
  process.env.ASAAS_API_KEY = "chave_de_teste";
  assert.equal(api.asaasConfigurado(), false, "sem o token não cobra: ninguém liberaria o acesso");
  process.env.ASAAS_WEBHOOK_TOKEN = "token_de_teste";
  assert.equal(api.asaasConfigurado(), true);
  process.env.ASAAS_API_KEY = guardado.chave ?? "";
  process.env.ASAAS_WEBHOOK_TOKEN = guardado.token ?? "";
});

test("cenário 4, troca de cartão: a página da fatura da cobrança recusada vem do Asaas", async () => {
  const cobranca = await api.consultarPagamento("pay_recusado");
  assert.equal(cobranca.invoiceUrl, "https://sandbox.asaas.com/i/pay_recusado");
});

test("cenário 5, cancelar: a assinatura é apagada no Asaas e a renovação não volta", async () => {
  assinaturas.set("sub_c5", { id: "sub_c5", status: "ACTIVE" });
  assert.equal(await api.cancelarAssinaturaNoAsaas("sub_c5"), null);
  assert.equal(assinaturas.has("sub_c5"), false);
  // Depois de apagada, o Asaas avisa SUBSCRIPTION_DELETED: o acesso só corta quando o mês pago acaba.
  const aviso = await decidir.decidirAviso(
    { id: "evt_c1", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_c5", externalReference: "smartdayz:u30" } },
    comMarca,
  );
  assert.deepEqual(aviso, [{ tipo: "cortar_se_vencido", userId: "u30" }]);
});

test.after(() => servidor.close());
