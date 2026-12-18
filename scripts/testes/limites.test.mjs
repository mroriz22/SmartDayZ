// Testes dos limites (teto da IA, trava do "esqueci a senha" e corpo do snapshot), com um Redis de mentira.
// Rodar: node --test --no-warnings scripts/testes/limites.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const limites = await import("../../src/lib/limites.ts");

/** Redis de mentira: INCR e EXPIRE em memória, guardando o prazo de cada chave. */
function redisFalso() {
  const valores = new Map();
  const prazos = new Map();
  return {
    valores,
    prazos,
    async incr(chave) {
      const n = (valores.get(chave) ?? 0) + 1;
      valores.set(chave, n);
      return n;
    },
    async expire(chave, segundos) {
      if (!valores.has(chave)) return 0;
      prazos.set(chave, segundos);
      return 1;
    },
  };
}

const quebrado = {
  incr: async () => {
    throw new Error("ECONNREFUSED");
  },
  expire: async () => {
    throw new Error("ECONNREFUSED");
  },
};
const travado = { incr: () => new Promise(() => {}), expire: () => new Promise(() => {}) };
const sincronoQueQuebra = {
  incr() {
    throw new Error("cliente fechado");
  },
  expire() {
    throw new Error("cliente fechado");
  },
};
const prefixo = (s) => `teste:${s}`;

test("contar soma 1 a cada pedido e põe prazo na chave", async () => {
  const r = redisFalso();
  assert.equal(await limites.contar(r, "k", 60), 1);
  assert.equal(await limites.contar(r, "k", 60), 2);
  assert.equal(r.prazos.get("k"), 60);
});

test("contar devolve null quando o Redis falha, trava ou quebra na hora (a rota segue)", async () => {
  assert.equal(await limites.contar(quebrado, "k", 60), null);
  assert.equal(await limites.contar(sincronoQueQuebra, "k", 60), null);
  const antes = Date.now();
  assert.equal(await limites.contar(travado, "k", 60, 50), null);
  assert.ok(Date.now() - antes < 1000, "não pode esperar o Redis travado");
});

test("IA: 60 pedidos no mês passam, o 61º é barrado", async () => {
  const r = redisFalso();
  const agora = new Date("2026-12-18T15:00:00Z");
  for (let i = 1; i <= limites.IA_POR_MES; i++) {
    assert.equal(await limites.cabeNoTetoDaIa(r, prefixo, "u1", agora), true, `pedido ${i}`);
  }
  assert.equal(limites.IA_POR_MES, 60);
  assert.equal(await limites.cabeNoTetoDaIa(r, prefixo, "u1", agora), false);
  assert.equal(await limites.cabeNoTetoDaIa(r, prefixo, "u1", agora), false);
  // a chave leva a conta e o mês em UTC, e some sozinha depois
  assert.ok(r.valores.has("teste:ia:u1:2026-12"));
  assert.equal(r.prazos.get("teste:ia:u1:2026-12"), 35 * 24 * 60 * 60);
});

test("IA: a cota soma o mês inteiro e volta no dia 1º (UTC); outra conta tem a sua", async () => {
  const r = redisFalso();
  // 30 no começo do mês e 30 no fim: o 61º, ainda em dezembro, é barrado
  for (let i = 0; i < 30; i++) await limites.cabeNoTetoDaIa(r, prefixo, "u1", new Date("2026-12-01T00:00:00Z"));
  for (let i = 0; i < 30; i++) await limites.cabeNoTetoDaIa(r, prefixo, "u1", new Date("2026-12-31T23:59:00Z"));
  assert.equal(await limites.cabeNoTetoDaIa(r, prefixo, "u1", new Date("2026-12-31T23:59:59Z")), false);
  assert.equal(await limites.cabeNoTetoDaIa(r, prefixo, "u2", new Date("2026-12-31T23:59:59Z")), true);
  assert.equal(await limites.cabeNoTetoDaIa(r, prefixo, "u1", new Date("2027-01-01T00:00:01Z")), true);
});

test("IA: sem Redis a IA segue funcionando", async () => {
  for (let i = 0; i < 80; i++) assert.equal(await limites.cabeNoTetoDaIa(quebrado, prefixo, "u1"), true);
});

test("IA: Retry-After e o aviso contam até o dia 1º do mês seguinte (UTC)", () => {
  assert.equal(limites.segundosAteProximoMes(new Date("2026-12-31T23:00:00Z")), 3600);
  assert.equal(limites.segundosAteProximoMes(new Date("2026-02-01T00:00:00Z")), 28 * 86400);
  assert.equal(limites.segundosAteProximoMes(new Date("2026-12-31T23:59:59.500Z")), 1);
  assert.equal(limites.diaDaVolta(new Date("2026-12-18T15:00:00Z")), "January 1");
  assert.equal(limites.diaDaVolta(new Date("2027-01-31T23:59:00Z")), "February 1");
  assert.equal(limites.diaDaVolta(new Date("2026-12-18T15:00:00Z"), "pt"), "1 de janeiro");
});

test("senha: 3 links por e-mail na hora; o 4º não sai, nem com maiúscula ou espaço", async () => {
  const r = redisFalso();
  const agora = new Date("2026-12-18T15:10:00Z");
  const ip = (n) => `203.0.113.${n}`;
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "ana@x.com", ip(1), agora), true);
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "Ana@X.com", ip(2), agora), true);
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, " ana@x.com ", ip(3), agora), true);
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "ana@x.com", ip(4), agora), false);
  // outro e-mail do mesmo IP segue
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "bia@x.com", ip(4), agora), true);
  // na hora seguinte volta
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "ana@x.com", ip(5), new Date("2026-12-18T16:00:00Z")), true);
});

test("senha: 10 pedidos por IP na hora, exista ou não a conta; o 11º não sai", async () => {
  const r = redisFalso();
  const agora = new Date("2026-12-18T15:10:00Z");
  for (let i = 1; i <= limites.SENHA_POR_IP_POR_HORA; i++) {
    assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, `pessoa${i}@x.com`, "198.51.100.7", agora), true, `pedido ${i}`);
  }
  assert.equal(limites.SENHA_POR_IP_POR_HORA, 10);
  assert.equal(limites.SENHA_POR_EMAIL_POR_HORA, 3);
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "nova@x.com", "198.51.100.7", agora), false);
  assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, "nova@x.com", "198.51.100.8", agora), true);
});

test("senha: sem IP conhecido vale só o limite por e-mail", async () => {
  const r = redisFalso();
  for (let i = 0; i < 20; i++) assert.equal(await limites.podeMandarLinkDeSenha(r, prefixo, `p${i}@x.com`, null), true);
});

test("senha: o Redis guarda só o resumo do e-mail e do IP, com prazo", async () => {
  const r = redisFalso();
  await limites.podeMandarLinkDeSenha(r, prefixo, "ana@x.com", "203.0.113.9");
  const chaves = [...r.valores.keys()].join(" ");
  assert.doesNotMatch(chaves, /ana|x\.com|203\.0\.113/);
  assert.match(chaves, /^teste:senha:(email|ip):[0-9a-f]{32}:\d+ teste:senha:(email|ip):[0-9a-f]{32}:\d+$/);
  for (const prazo of r.prazos.values()) assert.equal(prazo, 7200);
});

test("senha: sem Redis o link sai normalmente", async () => {
  for (let i = 0; i < 5; i++) assert.equal(await limites.podeMandarLinkDeSenha(quebrado, prefixo, "ana@x.com", "203.0.113.1"), true);
});

test("IP: vale o último do x-forwarded-for (o que o proxy viu); sem ele, o x-real-ip", () => {
  const h = (o) => new Headers(o);
  assert.equal(limites.ipDoPedido(h({ "x-forwarded-for": "203.0.113.5" })), "203.0.113.5");
  assert.equal(limites.ipDoPedido(h({ "x-forwarded-for": "1.2.3.4, 203.0.113.5" })), "203.0.113.5");
  assert.equal(limites.ipDoPedido(h({ "x-forwarded-for": " , ", "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(limites.ipDoPedido(h({})), null);
});

test("corpo: lê o texto inteiro abaixo do limite, com acento e emoji", async () => {
  const texto = JSON.stringify({ data: { titulo: "Reunião ☕ às 10h" } });
  const req = new Request("http://x/api", { method: "POST", body: texto });
  assert.equal(await limites.lerTextoAte(req, 1024), texto);
});

test("corpo: barra pelo content-length sem ler, e contando quando não há content-length", async () => {
  // o corpo é pequeno, mas o content-length diz que é grande: barra sem ler nada
  const comTamanho = new Request("http://x/api", { method: "POST", body: "abc", headers: { "content-length": "999999" } });
  assert.equal(await limites.lerTextoAte(comTamanho, 1024), null);

  let lidos = 0;
  const fluxo = new ReadableStream({
    pull(c) {
      lidos++;
      if (lidos > 100) c.close();
      else c.enqueue(new TextEncoder().encode("y".repeat(512)));
    },
  });
  const semTamanho = new Request("http://x/api", { method: "POST", body: fluxo, duplex: "half" });
  assert.equal(await limites.lerTextoAte(semTamanho, 1024), null);
  assert.ok(lidos < 10, `parou de ler cedo (leu ${lidos} pedaços)`);
});

test("corpo: o teto do snapshot é 2 MB e um ano de uso pesado cabe nele", () => {
  assert.equal(limites.SNAPSHOT_MAX_BYTES, 2 * 1024 * 1024);
  // 12 itens por dia durante um ano, no formato do agenda.v3 (~225 bytes por item)
  const item = {
    id: "mj1x2y3zab12",
    title: "Email Sarah about the contract renewal",
    date: "2026-03-14",
    time: "10:30",
    note: "Bring the signed copy and the notes from last",
    quad: "q2",
    done: true,
    doneAt: 1773486000000,
    sos: false,
    imp: true,
    urg: false,
    ai: false,
  };
  const ano = Buffer.byteLength(JSON.stringify(item)) * 12 * 365;
  assert.ok(ano < limites.SNAPSHOT_MAX_BYTES / 1.5, `um ano pesado tem ${ano} bytes`);
});
