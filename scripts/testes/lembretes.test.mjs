// Testes do lembrete na hora: a lista que a agenda monta (bloco <script id="lembretes"> de
// public/agenda.html) e o que o servidor aceita (src/lib/product/lembretes.ts).
// Rodar: node --test --no-warnings scripts/testes/lembretes.test.mjs
process.env.TZ = "America/Sao_Paulo";

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIAS_A_FRENTE, MAXIMO_DE_LEMBRETES, enderecoDeAviso, lerAssinatura, lerLista } from "../../src/lib/product/lembretes.ts";

const html = readFileSync(new URL("../../public/agenda.html", import.meta.url), "utf8");
const alvo = {};
for (const id of ["repeticao", "lembretes"]) {
  const bloco = new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`).exec(html);
  assert.ok(bloco, `a agenda precisa do bloco <script id="${id}">`);
  new Function("globalThis", bloco[1])(alvo);
}
const { SmartRepeat: R, SmartLembretes: L } = alvo;

const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const em = (texto) => new Date(texto).getTime();
const AGORA = em("2026-12-30T10:00:00");
const agenda = (dados, extra = {}) => ({
  contexts: [{ id: "p", name: "Pessoal" }],
  data: { p: { events: [], tasks: [], series: [], ...dados } },
  daysOff: [],
  ...extra,
});
const montar = (store, opcoes = {}) => L.montar(store, AGORA, { R, antes: 0, minutos: min, ...opcoes });
const evento = (id, date, time, extra = {}) => ({ id, title: id, date, time, done: false, ...extra });

test("entra o que tem hora, não foi feito e ainda vai acontecer", () => {
  const lista = montar(
    agenda({
      events: [
        evento("hoje", "2026-12-30", "14:00"),
        evento("passou", "2026-12-30", "09:00"),
        evento("feito", "2026-12-30", "15:00", { done: true }),
        evento("sem hora", "2026-12-30", ""),
        evento("longe", "2027-03-01", "14:00"),
      ],
      tasks: [
        { id: "começa amanhã", title: "x", start: "2026-12-31", due: "2027-01-05", time: "08:30", done: false },
        { id: "só prazo", title: "y", start: null, due: "2027-01-02", time: "11:00", done: false },
      ],
    }),
  );
  assert.deepEqual(
    lista.map((i) => [i.id, i.em]),
    [
      ["hoje", em("2026-12-30T14:00:00")],
      ["começa amanhã", em("2026-12-31T08:30:00")],
      ["só prazo", em("2027-01-02T11:00:00")],
    ],
  );
});

test("a antecedência adianta o aviso e tira o que já ficou em cima", () => {
  const store = agenda({ events: [evento("a", "2026-12-30", "10:20"), evento("b", "2026-12-30", "10:40")] });
  assert.deepEqual(montar(store, { antes: 30 }).map((i) => [i.id, i.em, i.hora]), [["b", em("2026-12-30T10:10:00"), "10:40"]]);
});

test("a série avisa todo dia pelos próximos 30, sem repetir o dia que já virou item", () => {
  const s = { id: "s", tipo: "task", regra: { freq: "day" }, de: "2026-12-01", ate: null, pula: ["2027-01-01"], modelo: { title: "Remédio", time: "20:00" } };
  const itens = [
    { id: "s.2026-12-30", serie: "s", dia: "2026-12-30", title: "Remédio", start: "2026-12-30", due: "2026-12-30", time: "20:00", done: true },
    { id: "s.2026-12-31", serie: "s", dia: "2026-12-31", title: "Remédio", start: "2026-12-31", due: "2026-12-31", time: "21:30", done: false },
  ];
  const lista = montar(agenda({ tasks: itens, series: [s] }));
  const dias = lista.map((i) => i.dia);
  assert.ok(!dias.includes("2026-12-30"), "o de hoje já foi feito");
  assert.ok(!dias.includes("2027-01-01"), "esse dia foi apagado da série");
  assert.equal(lista[0].hora, "21:30", "o dia mudado vale com a hora nova");
  assert.equal(new Set(lista.map((i) => i.id)).size, lista.length);
  assert.equal(dias.at(-1), "2027-01-29");
  assert.equal(lista.length, 29); // 31/12 a 29/01, menos o dia apagado
});

test("folga: a rotina das outras agendas não avisa, a da Pessoal avisa", () => {
  const serie = (id) => ({ id, tipo: "event", regra: { freq: "day" }, de: "2026-12-31", ate: "2026-12-31", pula: [], modelo: { title: id, time: "09:00" } });
  const lista = montar({
    contexts: [{ id: "p", name: "Pessoal" }, { id: "t", name: "Trabalho" }],
    data: { p: { events: [], tasks: [], series: [serie("casa")] }, t: { events: [], tasks: [], series: [serie("obra")] } },
    daysOff: ["2026-12-31"],
  });
  assert.deepEqual(lista.map((i) => i.id), ["casa.2026-12-31"]);
});

test("quem vai até 3h: 01:00 é a madrugada seguinte, como na linha do tempo", () => {
  const noite = (h) => (min(h) < 11 * 60 ? min(h) + 1440 : min(h));
  const lista = montar(agenda({ events: [evento("tarde", "2026-12-30", "01:00")] }), { minutos: noite });
  assert.equal(lista[0].em, em("2026-12-31T01:00:00"));
  // o mesmo item de ontem, se a pessoa abrir a agenda à 0h30
  const depois = L.montar(agenda({ events: [evento("tarde", "2026-12-30", "01:00")] }), em("2026-12-31T00:30:00"), { R, antes: 0, minutos: noite });
  assert.equal(depois.length, 1);
});

test("a lista para em 400, ficando com os mais próximos", () => {
  const events = Array.from({ length: 500 }, (_, i) => evento("e" + i, R.somaDias("2026-12-31", i % 25), "12:00"));
  const lista = montar(agenda({ events }));
  assert.equal(lista.length, L.MAXIMO);
  assert.equal(lista[0].dia, "2026-12-31");
});

test("a agenda e o servidor usam os mesmos limites", () => {
  assert.equal(L.DIAS, DIAS_A_FRENTE);
  assert.equal(L.MAXIMO, MAXIMO_DE_LEMBRETES);
});

test("só vale o endereço dos serviços de aviso dos navegadores", () => {
  for (const bom of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-bl2p.notify.windows.com/w/?token=abc",
  ]) assert.equal(enderecoDeAviso(bom), true, bom);
  for (const ruim of [
    "http://fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://fcm.googleapis.com.exemplo.com/x",
    "https://exemplo.com/?fcm.googleapis.com",
    "https://eu@fcm.googleapis.com/x",
    "https://push.apple.com.br/x",
    "http://127.0.0.1:5432/",
    "http://169.254.169.254/latest",
    "",
    null,
  ]) assert.equal(enderecoDeAviso(ruim), false, String(ruim));
  assert.equal(enderecoDeAviso("http://127.0.0.1:2529/a", "127.0.0.1:2529"), true, "o do teste, só quando configurado");
});

test("a assinatura precisa da chave e do segredo do tamanho certo", () => {
  const p256dh = Buffer.alloc(65, 4).toString("base64url"), auth = Buffer.alloc(16, 1).toString("base64url");
  const endpoint = "https://fcm.googleapis.com/fcm/send/abc";
  assert.deepEqual(lerAssinatura({ endpoint, expirationTime: null, keys: { p256dh, auth } }), { endpoint, keys: { p256dh, auth } });
  assert.equal(lerAssinatura({ endpoint, keys: { p256dh: "curta", auth } }), null);
  assert.equal(lerAssinatura({ endpoint, keys: { p256dh, auth: "" } }), null);
  assert.equal(lerAssinatura({ endpoint }), null);
  assert.equal(lerAssinatura("x"), null);
});

test("sem o Pro, o servidor joga fora o título mesmo que ele venha", () => {
  const itens = [
    { id: "b", em: AGORA + 2000, titulo: "Consulta", corpo: "Às 14:00" },
    { id: "a", em: AGORA + 1000, titulo: "x".repeat(500), corpo: 7 },
    { id: "a", em: AGORA + 1000 },
    { id: "passou", em: AGORA - 1 },
    { id: "longe", em: AGORA + 60 * 86_400_000 },
    { id: "", em: AGORA + 1000 },
    { id: "nan", em: "amanhã" },
    null,
  ];
  assert.deepEqual(lerLista(itens, AGORA, false), [
    { id: "a", em: AGORA + 1000, titulo: null, corpo: null },
    { id: "b", em: AGORA + 2000, titulo: null, corpo: null },
  ]);
  const pro = lerLista(itens, AGORA, true);
  assert.equal(pro[0].titulo.length, 140);
  assert.equal(pro[0].corpo, null);
  assert.deepEqual(pro[1], { id: "b", em: AGORA + 2000, titulo: "Consulta", corpo: "Às 14:00" });
  assert.equal(lerLista({ length: 1 }, AGORA, true), null);
});
