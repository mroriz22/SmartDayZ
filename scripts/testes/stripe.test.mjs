// Testes do provedor Stripe com a Stripe simulada (sem rede de verdade).
// Rodar: node --test --no-warnings scripts/testes/stripe.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { assinarAviso, eventoStripe, iniciarStripeFalso } from "./stripe-falso.mjs";

const CHAVE = "sk_test_falsa";
const SEGREDO = "whsec_falso";
const falso = await iniciarStripeFalso({ chave: CHAVE });
process.env.STRIPE_API_URL = falso.url;
process.env.STRIPE_SECRET_KEY = CHAVE;
process.env.STRIPE_WEBHOOK_SECRET = SEGREDO;
process.env.STRIPE_PRICE_ID = "price_pro_usd";

const { provedorStripe, conferirAssinatura, APP } = await import("../../src/lib/billing/provedores/stripe.ts");
const { escolherProvedor } = await import("../../src/lib/billing/provedor.ts");
const lista = { stripe: provedorStripe };
const nucleo = await import("../../src/lib/billing/nucleo.ts");

function aviso(evento, { segredo = SEGREDO, t } = {}) {
  const corpo = JSON.stringify(evento);
  return new Request("http://app/api/billing/webhook/stripe", {
    method: "POST",
    headers: { "stripe-signature": assinarAviso(corpo, segredo, t) },
    body: corpo,
  });
}

const meta = (userId) => ({ app: APP, smartdayz_user: userId });
const fim = Math.floor(Date.parse("2027-01-17T12:00:00Z") / 1000);
const fatura = (id, extra = {}) => ({
  id, object: "invoice", amount_paid: 799, currency: "usd", billing_reason: "subscription_cycle",
  subscription: "sub_x", subscription_details: { metadata: meta("u1") },
  lines: { data: [{ period: { start: fim - 2678400, end: fim } }] }, ...extra,
});

test("assinatura do aviso: certa passa; segredo errado, sem cabeçalho ou velha não", () => {
  const corpo = '{"id":"evt_1"}';
  const agora = Math.floor(Date.now() / 1000);
  assert.equal(conferirAssinatura(corpo, assinarAviso(corpo, SEGREDO, agora), SEGREDO, agora), true);
  assert.equal(conferirAssinatura(corpo, assinarAviso(corpo, "whsec_outro", agora), SEGREDO, agora), false);
  assert.equal(conferirAssinatura(corpo, null, SEGREDO, agora), false);
  assert.equal(conferirAssinatura(corpo, assinarAviso(corpo, SEGREDO, agora - 600), SEGREDO, agora), false);
  assert.equal(conferirAssinatura(corpo + " ", assinarAviso(corpo, SEGREDO, agora), SEGREDO, agora), false);
});

test("liga só com chave, segredo do webhook e preço; BILLING_PROVIDER=stripe escolhe a Stripe", () => {
  assert.equal(provedorStripe.configurado(), true);
  assert.equal(escolherProvedor({ BILLING_PROVIDER: "stripe" }, lista), provedorStripe);
  const guardado = process.env.STRIPE_PRICE_ID;
  delete process.env.STRIPE_PRICE_ID;
  assert.equal(provedorStripe.configurado(), false);
  assert.equal(escolherProvedor({ BILLING_PROVIDER: "stripe" }, lista), null, "sem preço: pagamento em configuração, sem erro");
  process.env.STRIPE_PRICE_ID = guardado;
});

test("assinar abre o Checkout da Stripe em modo assinatura, com o preço e a conta na metadata", async () => {
  const url = await provedorStripe.linkDeAssinatura({ userId: "u1", email: "ana@x.com", nome: "Ana", base: "https://smartdayz.com" });
  assert.match(url, /^https:\/\/checkout\.stripe\.test\//);
  const { form } = falso.estado.chamadas.at(-1);
  assert.equal(form.mode, "subscription");
  assert.equal(form.line_items["0"].price, "price_pro_usd");
  assert.equal(form.client_reference_id, "u1");
  assert.deepEqual(form.subscription_data.metadata, { app: "smartdayz", smartdayz_user: "u1" });
  assert.equal(form.success_url, "https://smartdayz.com/app?pro=ok");
});

test("aviso com assinatura errada é recusado (400)", async () => {
  const r = await provedorStripe.lerAviso(aviso(eventoStripe("invoice.paid", fatura("in_1")), { segredo: "whsec_outro" }));
  assert.deepEqual(r, { ok: false, status: 400, motivo: "invalid signature" });
});

test("primeira cobrança paga: libera até o fim do período, em USD, conta como venda", async () => {
  const ev = eventoStripe("invoice.paid", fatura("in_1", { billing_reason: "subscription_create" }));
  const r = await provedorStripe.lerAviso(aviso(ev));
  assert.equal(r.ok, true);
  assert.deepEqual(r.eventos, [{
    tipo: "pago", eventoId: ev.id, userId: "u1", pagamentoId: "in_1", assinaturaId: "sub_x",
    fimDoPeriodo: new Date(fim * 1000), valorCentavos: 799, moeda: "USD", primeiraCobranca: true,
  }]);
});

test("fatura no formato novo (invoice.parent) sem metadata: busca a conta na assinatura", async () => {
  const s = await provedorStripe.linkDeAssinatura({ userId: "u2", email: "b@x.com", nome: "B", base: "https://smartdayz.com" });
  assert.ok(s);
  const sub = Object.keys(falso.estado.assinaturas).at(-1);
  const ev = eventoStripe("invoice.paid", {
    id: "in_2", amount_paid: 799, currency: "usd", billing_reason: "subscription_cycle",
    parent: { type: "subscription_details", subscription_details: { subscription: sub, metadata: {} } },
    lines: { data: [{ period: { end: fim } }] },
  });
  const r = await provedorStripe.lerAviso(aviso(ev));
  assert.equal(r.eventos[0].userId, "u2");
  assert.equal(r.eventos[0].assinaturaId, sub);
  assert.equal(r.eventos[0].primeiraCobranca, false);
});

test("aviso de outro produto da mesma conta Stripe não mexe em nada (200 com lista vazia)", async () => {
  const ev = eventoStripe("invoice.paid", fatura("in_3", { subscription_details: { metadata: { app: "outro", smartdayz_user: "u1" } } }));
  assert.deepEqual(await provedorStripe.lerAviso(aviso(ev)), { ok: true, eventos: [] });
  const avulsa = eventoStripe("invoice.paid", { id: "in_4", amount_paid: 500, currency: "usd" });
  assert.deepEqual(await provedorStripe.lerAviso(aviso(avulsa)), { ok: true, eventos: [] });
  assert.deepEqual(await provedorStripe.lerAviso(aviso(eventoStripe("customer.created", { id: "cus_9" }))), { ok: true, eventos: [] });
});

test("renovação recusada vira recusado (o núcleo dá a folga)", async () => {
  const ev = eventoStripe("invoice.payment_failed", fatura("in_5"));
  const r = await provedorStripe.lerAviso(aviso(ev));
  assert.deepEqual(r.eventos, [{ tipo: "recusado", eventoId: ev.id, userId: "u1", pagamentoId: "in_5", assinaturaId: "sub_x" }]);
});

test("assinatura encerrada na Stripe desliga só a renovação", async () => {
  const ev = eventoStripe("customer.subscription.deleted", { id: "sub_x", object: "subscription", status: "canceled", metadata: meta("u1") });
  const r = await provedorStripe.lerAviso(aviso(ev));
  assert.deepEqual(r.eventos, [{ tipo: "assinatura_encerrada", eventoId: ev.id, userId: "u1", assinaturaId: "sub_x" }]);
});

test("estorno total corta; estorno parcial não", async () => {
  await fetch(falso.url + "/_teste/fatura", { method: "POST", body: JSON.stringify(fatura("in_6", { payment_intent: "pi_6" })) });
  const total = eventoStripe("charge.refunded", { id: "ch_6", refunded: true, invoice: "in_6" });
  assert.deepEqual((await provedorStripe.lerAviso(aviso(total))).eventos, [{ tipo: "estornado", eventoId: total.id, userId: "u1", pagamentoId: "in_6" }]);
  const semFatura = eventoStripe("charge.refunded", { id: "ch_7", refunded: true, payment_intent: "pi_6" });
  assert.equal((await provedorStripe.lerAviso(aviso(semFatura))).eventos[0].tipo, "estornado", "acha a fatura pelo pagamento (formato novo)");
  const parcial = eventoStripe("charge.refunded", { id: "ch_8", refunded: false, invoice: "in_6" });
  assert.deepEqual((await provedorStripe.lerAviso(aviso(parcial))).eventos, []);
});

test("trocar o cartão abre o Customer Portal do cliente da assinatura", async () => {
  await provedorStripe.linkDeAssinatura({ userId: "u3", email: "c@x.com", nome: "C", base: "https://smartdayz.com" });
  const sub = falso.estado.assinaturas[Object.keys(falso.estado.assinaturas).at(-1)];
  const url = await provedorStripe.linkDeTrocaDoCartao({ assinaturaId: sub.id, base: "https://smartdayz.com" });
  assert.equal(url, `https://billing.stripe.test/p/${sub.customer}`);
  assert.equal(falso.estado.chamadas.at(-1).form.return_url, "https://smartdayz.com/app");
});

test("cancelar cancela a assinatura na Stripe; cancelar de novo não dá erro", async () => {
  await provedorStripe.linkDeAssinatura({ userId: "u4", email: "d@x.com", nome: "D", base: "https://smartdayz.com" });
  const id = Object.keys(falso.estado.assinaturas).at(-1);
  await provedorStripe.cancelarRenovacao(id);
  assert.equal(falso.estado.assinaturas[id].status, "canceled");
  await provedorStripe.cancelarRenovacao(id);
  await assert.rejects(provedorStripe.cancelarRenovacao("sub_que_nao_existe"));
});

test("chave errada: a Stripe recusa e o erro sobe (a rota responde sem quebrar a agenda)", async () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_errada";
  await assert.rejects(provedorStripe.linkDeAssinatura({ userId: "u1", email: "a@x.com", nome: "A", base: "https://x" }), /401/);
  process.env.STRIPE_SECRET_KEY = CHAVE;
});

// A jornada inteira no núcleo, com os avisos da Stripe: primeira cobrança, renovação paga,
// renovação recusada (folga de 3 dias), troca de cartão que paga a mesma fatura, cancelamento.
test("jornada: assina, renova, recusa, troca o cartão, cancela", async () => {
  const DIA = 86_400_000;
  let fimAtual = null;
  const pagos = new Set();
  const folgas = new Set();
  let agora = new Date(fim * 1000 - 31 * DIA);
  const passo = async (ev) => {
    const [e] = (await provedorStripe.lerAviso(aviso(ev))).eventos;
    const pid = e.pagamentoId;
    const acoes = nucleo.decidir(e, { agora, fimAtual, pagamentoJaLiberou: pagos.has(pid), folgaJaDada: folgas.has(pid) });
    for (const a of acoes) {
      if (a.tipo === "liberar") { fimAtual = a.ate; pagos.add(pid); }
      if (a.tipo === "folga") { fimAtual = a.ate; folgas.add(pid); }
    }
    return acoes;
  };
  const periodo = (n) => ({ lines: { data: [{ period: { end: fim + n * 31 * 86400 } }] } });

  let a = await passo(eventoStripe("invoice.paid", fatura("in_j1", { billing_reason: "subscription_create", ...periodo(0) })));
  assert.equal(a[0].venda, true);
  assert.equal(fimAtual.getTime(), fim * 1000);

  agora = new Date(fim * 1000);
  a = await passo(eventoStripe("invoice.paid", fatura("in_j2", periodo(1))));
  assert.equal(a[0].venda, false);
  assert.equal(fimAtual.getTime(), (fim + 31 * 86400) * 1000);

  agora = new Date((fim + 31 * 86400) * 1000);
  await passo(eventoStripe("invoice.payment_failed", fatura("in_j3", periodo(2))));
  assert.equal(fimAtual.getTime(), agora.getTime() + 3 * DIA, "3 dias de folga");
  a = await passo(eventoStripe("invoice.payment_failed", fatura("in_j3", periodo(2))));
  assert.equal(a[0].tipo, "ignorar", "nova tentativa da Stripe não estica a folga");

  a = await passo(eventoStripe("invoice.paid", fatura("in_j3", periodo(2))));
  assert.equal(a[0].tipo, "liberar", "cartão trocado no portal paga a mesma fatura");
  assert.equal(fimAtual.getTime(), (fim + 2 * 31 * 86400) * 1000);

  const enc = (await provedorStripe.lerAviso(aviso(eventoStripe("customer.subscription.deleted", { id: "sub_x", metadata: meta("u1") })))).eventos[0];
  assert.deepEqual(nucleo.decidir(enc, { agora, fimAtual, pagamentoJaLiberou: false, folgaJaDada: false }), [
    { tipo: "renovacao_encerrada", userId: "u1", assinaturaId: "sub_x" },
  ], "cancelar mantém o acesso até o fim do período pago");
});

test.after(() => falso.fechar());
