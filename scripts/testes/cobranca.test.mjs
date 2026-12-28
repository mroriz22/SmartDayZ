// Testes do núcleo da cobrança (qualquer provedor), sem banco e sem rede.
// Rodar: node --test --no-warnings scripts/testes/cobranca.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const nucleo = await import("../../src/lib/billing/nucleo.ts");
const provedor = await import("../../src/lib/billing/provedor.ts");

const DIA = 86_400_000;
const agora = new Date("2026-12-17T12:00:00Z");
const situacao = (extra = {}) => ({ agora, fimAtual: null, pagamentoJaLiberou: false, folgaJaDada: false, ...extra });

test("primeira cobrança da assinatura libera até o fim do período e conta como venda", () => {
  const fim = new Date("2027-01-17T12:00:00Z");
  const acoes = nucleo.decidir(
    { tipo: "pago", eventoId: "e1", userId: "u1", pagamentoId: "p1", assinaturaId: "s1", fimDoPeriodo: fim, valorCentavos: 799, moeda: "USD" },
    situacao(),
  );
  assert.deepEqual(acoes, [
    {
      tipo: "liberar", userId: "u1", ate: fim, pagamentoId: "p1", assinaturaId: "s1",
      teste: false, venda: true, depoisDoTeste: false, valorCentavos: 799, moeda: "USD",
    },
  ]);
});

test("renovação paga estende a partir do fim atual (sem perder dias) e não conta como venda nova", () => {
  const fimAtual = new Date(agora.getTime() + 2 * DIA);
  const [acao] = nucleo.decidir(
    { tipo: "pago", eventoId: "e2", userId: "u1", pagamentoId: "p2", assinaturaId: "s1" },
    situacao({ fimAtual, assinaturaJaPagou: true }),
  );
  assert.equal(acao.tipo, "liberar");
  assert.equal(acao.venda, false);
  assert.equal(acao.ate.getTime(), fimAtual.getTime() + nucleo.DIAS_DO_PERIODO * DIA);
});

test("fim do período do provedor nunca encurta um acesso que já vai mais longe", () => {
  const fimAtual = new Date(agora.getTime() + 40 * DIA);
  const [acao] = nucleo.decidir(
    { tipo: "pago", eventoId: "e3", userId: "u1", pagamentoId: "p3", fimDoPeriodo: new Date(agora.getTime() + 30 * DIA) },
    situacao({ fimAtual }),
  );
  assert.equal(acao.ate.getTime(), fimAtual.getTime());
});

test("a mesma cobrança paga avisada duas vezes libera uma vez só", () => {
  const acoes = nucleo.decidir({ tipo: "pago", eventoId: "e4", userId: "u1", pagamentoId: "p1" }, situacao({ pagamentoJaLiberou: true }));
  assert.equal(acoes[0].tipo, "ignorar");
});

test("renovação recusada dá 3 dias de folga a partir do fim atual", () => {
  const fimAtual = new Date(agora.getTime() - 60_000);
  const acoes = nucleo.decidir({ tipo: "recusado", eventoId: "e5", userId: "u1", pagamentoId: "p5", assinaturaId: "s1" }, situacao({ fimAtual }));
  assert.deepEqual(acoes, [{ tipo: "folga", userId: "u1", ate: new Date(fimAtual.getTime() + nucleo.DIAS_DE_FOLGA * DIA), pagamentoId: "p5" }]);
});

test("nova tentativa recusada da mesma cobrança não estica a folga de novo", () => {
  const acoes = nucleo.decidir({ tipo: "recusado", eventoId: "e6", userId: "u1", pagamentoId: "p5", assinaturaId: "s1" }, situacao({ folgaJaDada: true }));
  assert.equal(acoes[0].tipo, "ignorar");
});

test("recusa que chega depois da cobrança já paga é ignorada", () => {
  const acoes = nucleo.decidir({ tipo: "recusado", eventoId: "e7", userId: "u1", pagamentoId: "p5", assinaturaId: "s1" }, situacao({ pagamentoJaLiberou: true }));
  assert.equal(acoes[0].tipo, "ignorar");
});

test("cobrança avulsa recusada não muda o acesso", () => {
  const acoes = nucleo.decidir({ tipo: "recusado", eventoId: "e8", userId: "u1", pagamentoId: "p8" }, situacao());
  assert.equal(acoes[0].tipo, "ignorar");
});

test("estorno corta na hora", () => {
  assert.deepEqual(nucleo.decidir({ tipo: "estornado", eventoId: "e9", userId: "u1", pagamentoId: "p1" }, situacao()), [
    { tipo: "cortar", userId: "u1" },
  ]);
});

test("assinatura encerrada só desliga a renovação: o período pago continua", () => {
  assert.deepEqual(nucleo.decidir({ tipo: "assinatura_encerrada", eventoId: "e10", userId: "u1", assinaturaId: "s1" }, situacao()), [
    { tipo: "renovacao_encerrada", userId: "u1", assinaturaId: "s1" },
  ]);
});

test("aviso sem conta do SmartDayZ é ignorado", () => {
  assert.equal(nucleo.decidir({ tipo: "estornado", eventoId: "e11", userId: "", pagamentoId: "p" }, situacao())[0].tipo, "ignorar");
});

// Teste grátis com cartão (17/12/2026): "7 dias grátis, mas precisa passar o cartão antes".
test("começo do teste libera o Pro até o fim do teste e não é venda", () => {
  const fimDoTeste = new Date(agora.getTime() + 7 * DIA);
  const [acao] = nucleo.decidir(
    { tipo: "pago", eventoId: "t1", userId: "u1", pagamentoId: "in_0", assinaturaId: "s1", fimDoPeriodo: fimDoTeste, valorCentavos: 0, moeda: "USD", teste: true },
    situacao(),
  );
  assert.equal(acao.tipo, "liberar");
  assert.equal(acao.teste, true);
  assert.equal(acao.venda, false, "teste não conta como compra (nem e-mail de Pro, nem Meta)");
  assert.equal(acao.ate.getTime(), fimDoTeste.getTime());
});

test("cobrança do 8º dia (fim do teste) é a venda e o e-mail fala do teste que virou Pro", () => {
  const fimDoTeste = new Date(agora.getTime() + 7 * DIA);
  const proximo = new Date(fimDoTeste.getTime() + 31 * DIA);
  const [acao] = nucleo.decidir(
    { tipo: "pago", eventoId: "t2", userId: "u1", pagamentoId: "in_1", assinaturaId: "s1", fimDoPeriodo: proximo, valorCentavos: 799, moeda: "USD" },
    situacao({ agora: fimDoTeste, fimAtual: fimDoTeste, assinaturaTeveTeste: true }),
  );
  assert.equal(acao.venda, true);
  assert.equal(acao.depoisDoTeste, true);
  assert.equal(acao.ate.getTime(), proximo.getTime());
});

test("aviso de fim do teste manda o e-mail; com o teste cancelado, não", () => {
  const fimDoTeste = new Date(agora.getTime() + 3 * DIA);
  const ev = { tipo: "teste_acabando", eventoId: "t3", userId: "u1", assinaturaId: "s1", fimDoTeste, valorCentavos: 799, moeda: "USD" };
  assert.deepEqual(nucleo.decidir(ev, situacao()), [
    { tipo: "avisar_fim_do_teste", userId: "u1", assinaturaId: "s1", fimDoTeste, valorCentavos: 799, moeda: "USD" },
  ]);
  assert.equal(nucleo.decidir({ ...ev, renovacaoCancelada: true }, situacao())[0].tipo, "ignorar");
});

test("um teste por pessoa: quem já teve teste ou assinatura assina sem teste", () => {
  assert.equal(nucleo.diasDeTesteParaAssinar(7, { jaTeveTeste: false, jaAssinou: false }), 7);
  assert.equal(nucleo.diasDeTesteParaAssinar(7, { jaTeveTeste: true, jaAssinou: false }), 0);
  assert.equal(nucleo.diasDeTesteParaAssinar(7, { jaTeveTeste: false, jaAssinou: true }), 0);
  assert.equal(nucleo.diasDeTesteParaAssinar(0, { jaTeveTeste: false, jaAssinou: false }), 0, "BILLING_TRIAL_DAYS=0 desliga");
});

test("BILLING_TRIAL_DAYS: padrão 7, 0 desliga, valor quebrado volta ao padrão", () => {
  assert.equal(nucleo.diasDeTesteDoAmbiente({}), 7);
  assert.equal(nucleo.diasDeTesteDoAmbiente({ BILLING_TRIAL_DAYS: "0" }), 0);
  assert.equal(nucleo.diasDeTesteDoAmbiente({ BILLING_TRIAL_DAYS: "14" }), 14);
  assert.equal(nucleo.diasDeTesteDoAmbiente({ BILLING_TRIAL_DAYS: "abc" }), 7);
});

test("preço em texto: $7.99/month; sem preço, null", () => {
  assert.equal(provedor.precoEmTexto({ centavos: 799, moeda: "USD", intervalo: "month" }), "$7.99/month");
  assert.equal(provedor.precoEmTexto(null), null);
});

test("sem BILLING_PROVIDER, ou com none, a venda fica desligada", () => {
  assert.equal(provedor.escolherProvedor({}, {}), null);
  assert.equal(provedor.escolherProvedor({ BILLING_PROVIDER: "none" }, {}), null);
  assert.equal(provedor.escolherProvedor({ BILLING_PROVIDER: "paddle" }, {}), null, "provedor que não existe na lista");
});

test("provedor da lista liga só com as chaves no ambiente", () => {
  let temChave = false;
  const falso = {
    id: "falso",
    moeda: "USD",
    configurado: () => temChave,
    linkDeAssinatura: async () => "https://pagamento.exemplo/checkout",
    cancelarRenovacao: async () => {},
    lerAviso: async () => ({ ok: true, eventos: [] }),
  };
  assert.equal(provedor.escolherProvedor({ BILLING_PROVIDER: "falso" }, { falso }), null);
  temChave = true;
  assert.equal(provedor.escolherProvedor({ BILLING_PROVIDER: " Falso " }, { falso }), falso);
});
