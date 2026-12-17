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
    { tipo: "pago", eventoId: "e1", userId: "u1", pagamentoId: "p1", assinaturaId: "s1", fimDoPeriodo: fim, valorCentavos: 799, moeda: "USD", primeiraCobranca: true },
    situacao(),
  );
  assert.deepEqual(acoes, [
    { tipo: "liberar", userId: "u1", ate: fim, pagamentoId: "p1", assinaturaId: "s1", venda: true, valorCentavos: 799, moeda: "USD" },
  ]);
});

test("renovação paga estende a partir do fim atual (sem perder dias) e não conta como venda nova", () => {
  const fimAtual = new Date(agora.getTime() + 2 * DIA);
  const [acao] = nucleo.decidir({ tipo: "pago", eventoId: "e2", userId: "u1", pagamentoId: "p2", assinaturaId: "s1" }, situacao({ fimAtual }));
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
