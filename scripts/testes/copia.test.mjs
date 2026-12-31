// Testes da cópia da agenda: o arquivo que a pessoa guarda e traz de volta (bloco
// <script id="copia"> de public/agenda.html).
// Rodar: node --test --no-warnings scripts/testes/copia.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../../public/agenda.html", import.meta.url), "utf8");
const bloco = /<script id="copia">([\s\S]*?)<\/script>/.exec(html);
assert.ok(bloco, 'a agenda precisa do bloco <script id="copia">');
const alvo = {};
new Function("globalThis", bloco[1])(alvo);
const C = alvo.SmartCopia;

const QUANDO = "2026-12-31T12:00:00.000Z";
const evento = (id, extra = {}) => ({ id, title: "Reunião", date: "2026-12-31", time: "14:00", note: "", done: false, doneAt: null, quad: null, sos: false, imp: true, urg: false, ai: false, ...extra });
const tarefa = (id, extra = {}) => ({ id, title: "Pagar conta", start: "2026-12-31", due: null, time: "09:00", done: false, doneAt: null, quad: "q2", ...extra });
const serie = (id, extra = {}) => ({ id, tipo: "event", regra: { freq: "week", dow: 1 }, de: "2026-12-01", ate: null, pula: [], modelo: { title: "Inglês", time: "18:00" }, ...extra });
const agenda = (dados = {}, extra = {}) => ({
  contexts: [{ id: "p", name: "Pessoal" }],
  active: "p",
  data: { p: { events: [], tasks: [], series: [], ...dados } },
  daysOff: ["2027-01-01"],
  updatedAt: 123,
  peak: { inicio: 9, fim: 12, origem: "mao" },
  day: { inicio: 7, fim: 23 },
  reminderBefore: 10,
  feriados: { cidade: { nome: "Olho d'Água das Flores", uf: "AL" }, avisar: true, resp: { "2027-01-25": "folga" } },
  ...extra,
});
const le = (store) => C.le(C.monta(store, QUANDO));

test("a cópia volta igual, com preferências e feriados", () => {
  const s = agenda({ events: [evento("e1")], tasks: [tarefa("t1")], series: [serie("s1")] });
  const l = le(s);
  assert.equal(l.ok, true);
  assert.equal(l.feitaEm, QUANDO);
  assert.equal(l.fora, 0);
  assert.deepEqual(l.store, s);
});

test("título, nota e nome da agenda podem ter qualquer sinal", () => {
  const s = agenda({ events: [evento("e1", { title: '<b>"Ana" & Bia</b>', note: "<img src=x onerror=alert(1)>" })], series: [serie("s1", { modelo: { title: "R&D <3", time: "10:00", note: "a > b" } })] });
  s.contexts[0].name = "Pão & Cia";
  const l = le(s);
  assert.equal(l.fora, 0);
  assert.deepEqual(l.store, s);
});

test("HTML fora do que a pessoa escreve tira o item, em qualquer campo e nível", () => {
  const mau = "<img src=x onerror=alert(1)>";
  const s = agenda({
    events: [evento("ok"), evento("e2", { time: mau }), evento(mau), evento("e4", { quad: mau }), evento("e5", { extra: { fundo: [mau] } }), evento("e6", { [mau]: 1 })],
    tasks: [tarefa("t1", { due: mau }), tarefa("t2", { time: '"><script>' })],
    series: [serie("s1", { regra: { freq: mau } }), serie("s2", { modelo: { title: "x", time: mau } })],
  });
  const l = le(s);
  assert.equal(l.ok, true);
  assert.deepEqual(l.store.data.p.events.map((e) => e.id), ["ok"]);
  assert.deepEqual(l.store.data.p.tasks, []);
  assert.deepEqual(l.store.data.p.series, []);
  assert.equal(l.fora, 9);
});

test("preferência com HTML volta ao padrão, sem perder a agenda", () => {
  const l = le(agenda({ events: [evento("e1")] }, { peak: { inicio: 9, fim: 12, origem: "<b>" }, feriados: { cidade: { nome: "<img>", uf: "SP" } }, daysOff: ["2027-01-01", "<b>", 3] }));
  assert.equal(l.ok, true);
  assert.equal("peak" in l.store, false);
  assert.equal("feriados" in l.store, false);
  assert.deepEqual(l.store.daysOff, ["2027-01-01"]);
  assert.equal(l.store.data.p.events.length, 1);
});

test("título que não é texto, data torta e item que não é item ficam de fora", () => {
  const l = le(agenda({ events: [evento("a", { title: { x: 1 } }), evento("b", { date: "amanhã" }), null, "texto", evento("c", { date: undefined })], tasks: [tarefa("d", { time: 9 })] }));
  assert.deepEqual(l.store.data.p, { events: [], tasks: [], series: [] });
  assert.equal(l.fora, 6);
});

test("série que a agenda não sabe repetir fica de fora e é contada", () => {
  const texto = C.monta(agenda({ series: [serie("s1"), serie("s2", { regra: { freq: "eclipse" } })] }), QUANDO);
  const l = C.le(texto, (s) => s.regra.freq === "week");
  assert.deepEqual(l.store.data.p.series.map((s) => s.id), ["s1"]);
  assert.equal(l.fora, 1);
});

test("tarefa antiga, sem dia de início, continua valendo", () => {
  const velha = { id: "t0", title: "Antiga", due: "2026-10-01", done: false };
  const l = le(agenda({ tasks: [velha, { id: "t1", title: "Sem data", due: "", done: true }] }));
  assert.equal(l.fora, 0);
  assert.equal(l.store.data.p.tasks.length, 2);
});

test("agenda com nome de propriedade do JavaScript não estraga nada", () => {
  const texto = '{"app":"smartdayz","copia":1,"feitaEm":"' + QUANDO + '","store":{"contexts":[{"id":"__proto__","name":"x"},{"id":"constructor","name":"y"},{"id":"constructor","name":"de novo"}],"data":{"__proto__":{"events":[]}},"__proto__":{"sujo":true}}}';
  const l = C.le(texto);
  assert.equal(l.ok, true);
  assert.deepEqual(l.store.contexts.map((c) => c.id), ["constructor"]);
  assert.deepEqual(l.store.data.constructor, { events: [], tasks: [], series: [] });
  assert.equal({}.events, undefined);
  assert.equal({}.sujo, undefined);
  assert.equal(l.store.sujo, undefined);
});

test("diz por que não leu", () => {
  const inteira = C.monta(agenda({ events: [evento("e1")] }), QUANDO);
  const erro = (t) => { const l = C.le(t); assert.equal(l.ok, false); return l.erro; };
  assert.equal(erro(""), "vazia");
  assert.equal(erro("  \n"), "vazia");
  assert.equal(erro(null), "vazia");
  assert.equal(erro(inteira.slice(0, -20)), "ilegivel");
  assert.equal(erro("oi"), "ilegivel");
  assert.equal(erro("[]"), "ilegivel");
  assert.equal(erro('{"app":"smartdayz","copia":1,"store":{"contexts":[]}}'), "ilegivel");
  assert.equal(erro('{"contexts":[{"id":"a","name":"b"}]}'), "ilegivel");
  assert.equal(erro('{"app":"ikesu","copia":1,"estado":{}}'), "outra");
  assert.equal(erro('{"app":"smartdayz","copia":2,"store":{}}'), "nova");
  assert.equal(erro("x".repeat(8000001)), "grande");
});

test("texto colado com espaço ou marca de arquivo no começo é lido", () => {
  assert.equal(C.le("\uFEFF\n " + C.monta(agenda(), QUANDO) + " \n").ok, true);
});

test("a conta não repete o que se repete nem a entrega da tarefa", () => {
  const s = agenda({
    events: [evento("e1"), evento("s1.2026-12-07", { serie: "s1" }), evento("s1.2026-12-14", { serie: "s1" })],
    tasks: [tarefa("t1", { due: "2027-01-05" }), tarefa("t2", { entrega: true, parentId: "t1" })],
    series: [serie("s1")],
  });
  assert.deepEqual(C.conta(s), { agendas: 1, compromissos: 1, tarefas: 1, repetidos: 1, total: 3 });
});

test("convida só quem tem o que perder, e no máximo uma vez por mês", () => {
  const cheia = agenda({ events: [1, 2, 3, 4, 5].map((n) => evento("e" + n)) });
  const agora = Date.parse("2026-12-31T12:00:00Z");
  const ha = (dias) => new Date(agora - dias * 86400000).toISOString();
  const convida = (s, ultima, agoraNao) => C.convida(s, { ultima, agoraNao, agora });
  assert.equal(convida(agenda({ events: [evento("e1")] }), null, null), false);
  assert.equal(convida(cheia, null, null), true);
  assert.equal(convida(cheia, ha(3), null), false);
  assert.equal(convida(cheia, null, ha(29)), false);
  assert.equal(convida(cheia, ha(31), ha(31)), true);
  assert.equal(convida(cheia, "lixo", null), true);
});
