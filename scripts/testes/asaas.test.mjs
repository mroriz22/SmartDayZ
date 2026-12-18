// Testes do provedor Asaas (cobrança da versão BR) com o Asaas simulado (sem rede de verdade).
// Rodar: node --test --no-warnings scripts/testes/asaas.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { iniciarAsaasFalso } from "./asaas-falso.mjs";

const CHAVE = "$aact_teste_falsa";
const TOKEN = "token-do-roteador-falso";
const falso = await iniciarAsaasFalso({ chave: CHAVE });
process.env.ASAAS_API_URL = falso.url;
process.env.ASAAS_API_KEY = CHAVE;
process.env.ASAAS_WEBHOOK_TOKEN = TOKEN;

const { criarProvedorAsaas, diaEmBrasilia, fimDoDia, PREFIXO } = await import("../../src/lib/billing/provedores/asaas.ts");
const { escolherProvedor, precoEmTexto } = await import("../../src/lib/billing/provedor.ts");
const nucleo = await import("../../src/lib/billing/nucleo.ts");

/** Vínculos em memória (no app ficam em billing_event). */
function vinculosEmMemoria() {
  const checkouts = new Map();
  const assinaturas = new Map();
  return {
    checkouts,
    assinaturas,
    async guardarCheckout(id, dados) {
      if (!checkouts.has(id)) checkouts.set(id, dados);
    },
    async acharCheckout(id) {
      return checkouts.get(id) ?? null;
    },
    async guardarAssinatura(id, userId) {
      if (!assinaturas.has(id)) assinaturas.set(id, userId);
    },
    async acharAssinatura(id) {
      return assinaturas.get(id) ?? null;
    },
  };
}

function aviso(corpo, token = TOKEN) {
  return new Request("http://app/api/billing/webhook/asaas", {
    method: "POST",
    headers: token === null ? {} : { "asaas-access-token": token },
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
}

async function ler(prov, corpo) {
  const r = await prov.lerAviso(aviso(corpo));
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.eventos;
}

const DIA = 86_400_000;
let seq = 0;
const evt = () => `evt_${++seq}`;

/** Abre um Checkout pela conta e devolve o id dele (como se a pessoa tivesse cadastrado o cartão). */
async function abrirCheckout(prov, userId, diasDeTeste) {
  await prov.linkDeAssinatura({ userId, email: `${userId}@x.com`, nome: "Ana", base: "https://smartdayz.com", diasDeTeste });
  return Object.keys(falso.estado.checkouts).at(-1);
}

test("liga só com a chave e o token; BILLING_PROVIDER_BR=asaas escolhe o Asaas na versão BR", () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  const lista = { asaas: prov };
  assert.equal(prov.configurado(), true);
  assert.equal(escolherProvedor({ BILLING_PROVIDER_BR: "asaas" }, lista, "BILLING_PROVIDER_BR"), prov);
  assert.equal(escolherProvedor({ BILLING_PROVIDER_BR: "asaas" }, lista), null, "a versão em inglês não usa o Asaas");
  const guardado = process.env.ASAAS_WEBHOOK_TOKEN;
  delete process.env.ASAAS_WEBHOOK_TOKEN;
  assert.equal(prov.configurado(), false, "sem o token ninguém libera o Pro depois de pagar");
  assert.equal(escolherProvedor({ BILLING_PROVIDER_BR: "asaas" }, lista, "BILLING_PROVIDER_BR"), null);
  process.env.ASAAS_WEBHOOK_TOKEN = guardado;
});

test("preço em real sai em português; em dólar continua igual", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  assert.equal(precoEmTexto(await prov.preco()), "R$ 14,90/mês");
  assert.equal(precoEmTexto({ centavos: 799, moeda: "USD", intervalo: "month" }), "$7.99/month");
});

test("assinar abre o Checkout só no cartão, recorrente, com 7 dias grátis e sem cliente", async () => {
  const v = vinculosEmMemoria();
  const prov = criarProvedorAsaas(v, 1490);
  const antes = Date.now();
  const link = await prov.linkDeAssinatura({ userId: "u1", email: "ana@x.com", nome: "Ana", base: "https://smartdayz.com", diasDeTeste: 7 });
  assert.match(link, /^https:\/\/sandbox\.asaas\.test\/checkoutSession\/show\?id=chk_/);
  const id = Object.keys(falso.estado.checkouts).at(-1);
  const c = falso.estado.checkouts[id];
  assert.deepEqual(c.billingTypes, ["CREDIT_CARD"], "sem Pix nem boleto");
  assert.deepEqual(c.chargeTypes, ["RECURRENT"]);
  assert.equal(c.customer, undefined, "com customer o Asaas pede o endereço completo");
  assert.equal(c.externalReference, `${PREFIXO}u1`);
  assert.equal(c.subscription.cycle, "MONTHLY");
  assert.equal(c.subscription.nextDueDate, diaEmBrasilia(new Date(antes + 7 * DIA)), "1ª cobrança no 8º dia");
  assert.equal(c.items[0].value, 14.9);
  assert.equal(c.items[0].quantity, 1);
  assert.match(c.items[0].description, /Hoje não cobramos nada/);
  assert.equal(c.callback.successUrl, "https://smartdayz.com/br/app?pro=teste");
  assert.equal(c.callback.cancelUrl, "https://smartdayz.com/br/app?pro=cancelado");
  assert.deepEqual(await v.acharCheckout(id), { userId: "u1", diasDeTeste: 7, primeiroVencimento: c.subscription.nextDueDate });
});

test("quem já teve teste assina sem teste: 1ª cobrança hoje e volta com ?pro=ok", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  await prov.linkDeAssinatura({ userId: "u2", email: "b@x.com", nome: "Bia", base: "https://smartdayz.com", diasDeTeste: 0 });
  const c = Object.values(falso.estado.checkouts).at(-1);
  assert.equal(c.subscription.nextDueDate, diaEmBrasilia(new Date()));
  assert.equal(c.callback.successUrl, "https://smartdayz.com/br/app?pro=ok");
  assert.doesNotMatch(c.items[0].description, /grátis/);
});

test("aviso sem o token do roteador, com token errado ou quebrado é recusado", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  for (const token of [null, "", "outro-token", `${TOKEN}x`]) {
    const r = await prov.lerAviso(aviso({ id: evt(), event: "PAYMENT_CONFIRMED" }, token));
    assert.equal(r.ok, false);
    assert.equal(r.status, 401);
  }
  const quebrado = await prov.lerAviso(aviso("{não é json"));
  assert.deepEqual([quebrado.ok, quebrado.status], [false, 400]);
});

test("aviso de outro app da conta responde 200 sem perguntar nada ao Asaas", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  const antes = falso.estado.chamadas.length;
  for (const ref of ["printsaas:abc", "vigia-precos:9", "2f1c0e1a-uuid-do-guipa"]) {
    assert.deepEqual(await ler(prov, { id: evt(), event: "PAYMENT_CONFIRMED", payment: { id: "pay_x", externalReference: ref } }), []);
  }
  // sem referência e sem nada que case com este app (assinatura ou Checkout de outro app)
  assert.deepEqual(await ler(prov, { id: evt(), event: "PAYMENT_CONFIRMED", payment: { id: "pay_y", subscription: "sub_de_outro" } }), []);
  assert.deepEqual(
    await ler(prov, { id: evt(), event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_z", checkoutSession: "chk_de_outro" } }),
    [],
  );
  assert.equal(falso.estado.chamadas.length, antes);
});

test("assinatura criada pelo Checkout com teste: começa o teste até o dia da 1ª cobrança e grava a referência", async () => {
  const v = vinculosEmMemoria();
  const prov = criarProvedorAsaas(v, 1490);
  const chk = await abrirCheckout(prov, "u3", 7);
  const venc = falso.estado.checkouts[chk].subscription.nextDueDate;
  falso.guardarPagamento({ id: "pay_t1", subscription: "sub_t1", checkoutSession: chk, status: "PENDING", dueDate: venc, value: 14.9, externalReference: null });
  const eventos = await ler(prov, {
    id: "evt_sub_t1",
    event: "SUBSCRIPTION_CREATED",
    subscription: { id: "sub_t1", checkoutSession: chk, externalReference: null, nextDueDate: "2099-01-01" },
  });
  assert.equal(eventos.length, 1);
  const [e] = eventos;
  assert.equal(e.tipo, "pago");
  assert.equal(e.teste, true);
  assert.equal(e.userId, "u3");
  assert.equal(e.pagamentoId, "teste:sub_t1");
  assert.equal(e.assinaturaId, "sub_t1");
  assert.equal(e.valorCentavos, 0);
  assert.equal(e.fimDoPeriodo.toISOString(), fimDoDia(venc).toISOString(), "o teste vai até o fim do dia da 1ª cobrança, não até o nextDueDate");
  assert.equal(await v.acharAssinatura("sub_t1"), "u3");
  assert.equal(falso.estado.assinaturas.sub_t1.externalReference, "smartdayz:u3");
  assert.equal(falso.estado.assinaturas.sub_t1.updatePendingPayments, true);
  assert.equal(falso.estado.pagamentos.pay_t1.externalReference, "smartdayz:u3");
  // o aviso da 1ª cobrança chega depois: o mesmo começo de teste, que o núcleo não repete
  const repetido = await ler(prov, { id: evt(), event: "PAYMENT_CREATED", payment: falso.estado.pagamentos.pay_t1 });
  assert.deepEqual(repetido.map((x) => x.pagamentoId), ["teste:sub_t1"]);
  const [acao] = nucleo.decidir(repetido[0], { agora: new Date(), fimAtual: e.fimDoPeriodo, pagamentoJaLiberou: true, folgaJaDada: false });
  assert.equal(acao.tipo, "ignorar");
});

test("aviso da 1ª cobrança antes do da assinatura também começa o teste, uma vez só", async () => {
  const v = vinculosEmMemoria();
  const prov = criarProvedorAsaas(v, 1490);
  const chk = await abrirCheckout(prov, "u4", 7);
  const venc = falso.estado.checkouts[chk].subscription.nextDueDate;
  const pag = { id: "pay_t2", subscription: "sub_t2", checkoutSession: chk, status: "PENDING", dueDate: venc, value: 14.9, externalReference: null };
  falso.guardarPagamento(pag);
  const primeiro = await ler(prov, { id: evt(), event: "PAYMENT_CREATED", payment: pag });
  assert.equal(primeiro.length, 1);
  assert.equal(primeiro[0].pagamentoId, "teste:sub_t2");
  // aviso da assinatura depois (ou o mesmo aviso de novo, porque o banco falhou no meio): mesmo teste
  const depois = await ler(prov, { id: evt(), event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_t2", checkoutSession: chk } });
  assert.deepEqual(depois.map((x) => x.pagamentoId), ["teste:sub_t2"], "o núcleo ignora pelo pagamentoId repetido");
  assert.equal(await v.acharAssinatura("sub_t2"), "u4");
});

test("sem teste: a assinatura só fica ligada; o Pro libera quando a cobrança for paga", async () => {
  const v = vinculosEmMemoria();
  const prov = criarProvedorAsaas(v, 1490);
  const chk = await abrirCheckout(prov, "u5", 0);
  assert.deepEqual(await ler(prov, { id: evt(), event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_s1", checkoutSession: chk } }), []);
  assert.equal(await v.acharAssinatura("sub_s1"), "u5");
});

test("cobrança paga: o Asaas confirma antes e o Pro vale até o mesmo dia do mês seguinte", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  falso.guardarPagamento({ id: "pay_p1", subscription: "sub_p1", status: "CONFIRMED", dueDate: "2027-01-31", value: 14.9 });
  const [e] = await ler(prov, {
    id: evt(),
    event: "PAYMENT_CONFIRMED",
    payment: { id: "pay_p1", subscription: "sub_p1", externalReference: "smartdayz:u6", status: "CONFIRMED", dueDate: "2027-01-31" },
  });
  assert.equal(e.tipo, "pago");
  assert.equal(e.userId, "u6");
  assert.equal(e.teste, undefined);
  assert.equal(e.valorCentavos, 1490);
  assert.equal(e.moeda, "BRL");
  assert.equal(e.assinaturaId, "sub_p1");
  assert.equal(e.fimDoPeriodo.toISOString(), "2027-03-01T02:59:59.000Z", "31/01 + 1 mês = fim do dia 28/02 em Brasília");
  // aviso falso ou velho: o Asaas diz que ainda não foi paga
  falso.guardarPagamento({ id: "pay_p2", subscription: "sub_p1", status: "PENDING", dueDate: "2027-02-28", value: 14.9 });
  assert.deepEqual(
    await ler(prov, { id: evt(), event: "PAYMENT_RECEIVED", payment: { id: "pay_p2", externalReference: "smartdayz:u6", status: "RECEIVED" } }),
    [],
  );
});

test("recusa, estorno e assinatura apagada viram os eventos do núcleo", async () => {
  const v = vinculosEmMemoria();
  await v.guardarAssinatura("sub_r1", "u7");
  const prov = criarProvedorAsaas(v, 1490);
  falso.guardarPagamento({ id: "pay_r1", subscription: "sub_r1", status: "OVERDUE", dueDate: "2027-01-05", invoiceUrl: "https://sandbox.asaas.test/i/pay_r1" });
  const [recusa] = await ler(prov, { id: evt(), event: "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", payment: { id: "pay_r1", subscription: "sub_r1" } });
  assert.deepEqual(recusa, { tipo: "recusado", eventoId: recusa.eventoId, userId: "u7", pagamentoId: "pay_r1", assinaturaId: "sub_r1" });
  // recusa velha de cobrança que passou na segunda tentativa: nada
  falso.guardarPagamento({ id: "pay_r2", subscription: "sub_r1", status: "CONFIRMED" });
  assert.deepEqual(await ler(prov, { id: evt(), event: "PAYMENT_OVERDUE", payment: { id: "pay_r2", subscription: "sub_r1" } }), []);
  const [estorno] = await ler(prov, { id: evt(), event: "PAYMENT_REFUNDED", payment: { id: "pay_r2", externalReference: "smartdayz:u7" } });
  assert.equal(estorno.tipo, "estornado");
  assert.equal(estorno.userId, "u7");
  const [fim] = await ler(prov, { id: evt(), event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_r1", externalReference: "smartdayz:u7" } });
  assert.deepEqual(fim, { tipo: "assinatura_encerrada", eventoId: fim.eventoId, userId: "u7", assinaturaId: "sub_r1" });
  // evento que não muda nada
  assert.deepEqual(await ler(prov, { id: evt(), event: "PAYMENT_UPDATED", payment: { id: "pay_r1", subscription: "sub_r1" } }), []);
});

test("cancelar apaga a assinatura no Asaas (as cobranças pendentes somem); repetir não dá erro", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  falso.guardarPagamento({ id: "pay_c1", subscription: "sub_c1", status: "PENDING", dueDate: "2027-01-10" });
  await prov.cancelarRenovacao("sub_c1");
  assert.ok(falso.estado.apagadas.includes("sub_c1"));
  assert.equal(falso.estado.pagamentos.pay_c1.status, "DELETED", "quem cancela no teste não é cobrado no 8º dia");
  await prov.cancelarRenovacao("sub_c1");
});

test("trocar o cartão abre a fatura recusada para pagar com outro cartão", async () => {
  const prov = criarProvedorAsaas(vinculosEmMemoria(), 1490);
  falso.guardarPagamento({ id: "pay_k1", subscription: "sub_k1", status: "RECEIVED", dueDate: "2026-12-01", invoiceUrl: "https://sandbox.asaas.test/i/velha" });
  falso.guardarPagamento({ id: "pay_k2", subscription: "sub_k1", status: "OVERDUE", dueDate: "2027-01-01", invoiceUrl: "https://sandbox.asaas.test/i/pay_k2" });
  assert.equal(await prov.linkDeTrocaDoCartao({ assinaturaId: "sub_k1", base: "https://smartdayz.com" }), "https://sandbox.asaas.test/i/pay_k2");
  assert.equal(await prov.linkDeTrocaDoCartao({ assinaturaId: "sub_sem_fatura", base: "https://smartdayz.com" }), null);
});

test("jornada com o núcleo: teste com cartão não é venda; a cobrança do 8º dia é a venda depois do teste", async () => {
  const v = vinculosEmMemoria();
  const prov = criarProvedorAsaas(v, 1490);
  const chk = await abrirCheckout(prov, "u8", 7);
  const venc = falso.estado.checkouts[chk].subscription.nextDueDate;
  falso.guardarPagamento({ id: "pay_j1", subscription: "sub_j1", checkoutSession: chk, status: "PENDING", dueDate: venc, value: 14.9 });
  const [inicio] = await ler(prov, { id: evt(), event: "SUBSCRIPTION_CREATED", subscription: { id: "sub_j1", checkoutSession: chk } });
  const agora = new Date();
  const [liberaTeste] = nucleo.decidir(inicio, { agora, fimAtual: null, pagamentoJaLiberou: false, folgaJaDada: false });
  assert.equal(liberaTeste.tipo, "liberar");
  assert.equal(liberaTeste.teste, true);
  assert.equal(liberaTeste.venda, false, "o começo do teste não é venda");

  falso.guardarPagamento({ id: "pay_j1", status: "CONFIRMED" });
  const [pago] = await ler(prov, { id: evt(), event: "PAYMENT_CONFIRMED", payment: falso.estado.pagamentos.pay_j1 });
  const [venda] = nucleo.decidir(pago, {
    agora,
    fimAtual: liberaTeste.ate,
    pagamentoJaLiberou: false,
    folgaJaDada: false,
    assinaturaJaPagou: false,
    assinaturaTeveTeste: true,
  });
  assert.equal(venda.venda, true);
  assert.equal(venda.depoisDoTeste, true);
  assert.ok(venda.ate.getTime() > liberaTeste.ate.getTime() + 27 * DIA, "um mês depois do fim do teste");
});

test("fimDoDia: fim do dia em Brasília, com o último dia do mês mais curto", () => {
  assert.equal(fimDoDia("2026-12-25").toISOString(), "2026-12-26T02:59:59.000Z");
  assert.equal(fimDoDia("2027-01-31", 1).toISOString(), "2027-03-01T02:59:59.000Z");
  assert.equal(fimDoDia("2026-12-15", 1).toISOString(), "2027-01-16T02:59:59.000Z");
  assert.equal(fimDoDia("data ruim"), null);
});

test.after(() => falso.fechar());
