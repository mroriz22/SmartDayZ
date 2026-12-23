// Testes das regras de repetição da agenda: dias que caem, rótulos e iCalendar. As regras ficam no
// bloco <script id="repeticao"> de public/agenda.html, e o teste roda esse mesmo bloco.
// Rodar: node --test --no-warnings scripts/testes/repeticao.test.mjs
// Fuso de Nova York (o da maioria das contas), para passar pelas trocas de horário de verão.
process.env.TZ = "America/New_York";

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../../public/agenda.html", import.meta.url), "utf8");
const bloco = /<script id="repeticao">([\s\S]*?)<\/script>/.exec(html);
assert.ok(bloco, "a agenda precisa do bloco <script id=\"repeticao\">");
const alvo = {};
new Function("globalThis", bloco[1])(alvo);
const R = alvo.SmartRepeat;

const serie = (regra, de, extra = {}) => ({ id: "s1", tipo: "task", regra, de, ate: null, pula: [], modelo: {}, ...extra });

test("a regra pega o dia da semana e o dia do mês do primeiro dia", () => {
  assert.deepEqual(R.regraDe("week", "2026-12-17"), { freq: "week", dow: 4 }); // quinta
  assert.deepEqual(R.regraDe("month", "2026-12-17"), { freq: "month", dom: 17 });
  assert.deepEqual(R.regraDe("day", "2026-12-17"), { freq: "day" });
  assert.deepEqual(R.regraDe("weekdays", "2026-12-17"), { freq: "weekdays" });
  assert.equal(R.regraDe("year", "2026-12-17"), null);
  assert.equal(R.regraDe("", "2026-12-17"), null);
});

test("todo dia, dias úteis e toda semana", () => {
  assert.equal(R.bate({ freq: "day" }, "2026-12-19"), true);
  assert.equal(R.bate({ freq: "weekdays" }, "2026-12-18"), true); // sexta
  assert.equal(R.bate({ freq: "weekdays" }, "2026-12-19"), false); // sábado
  assert.equal(R.bate({ freq: "weekdays" }, "2026-12-20"), false); // domingo
  assert.equal(R.bate({ freq: "weekdays" }, "2026-12-21"), true); // segunda
  assert.equal(R.bate({ freq: "week", dow: 4 }, "2026-12-24"), true);
  assert.equal(R.bate({ freq: "week", dow: 4 }, "2026-12-25"), false);
  assert.equal(R.bate(null, "2026-12-25"), false);
});

test("todo mês no dia 31 cai no último dia dos meses curtos", () => {
  const dia31 = { freq: "month", dom: 31 };
  assert.equal(R.bate(dia31, "2027-01-31"), true);
  assert.equal(R.bate(dia31, "2027-02-28"), true);
  assert.equal(R.bate(dia31, "2027-02-27"), false);
  assert.equal(R.bate(dia31, "2028-02-29"), true); // ano bissexto
  assert.equal(R.bate(dia31, "2028-02-28"), false);
  assert.equal(R.bate(dia31, "2027-04-30"), true);
  const dia30 = { freq: "month", dom: 30 };
  assert.equal(R.bate(dia30, "2027-01-30"), true);
  assert.equal(R.bate(dia30, "2027-01-31"), false);
  assert.equal(R.bate(dia30, "2027-02-28"), true);
  assert.equal(R.bate({ freq: "month", dom: 15 }, "2027-02-15"), true);
});

test("a série respeita o começo, o fim e os dias apagados", () => {
  const s = serie({ freq: "day" }, "2026-12-18", { ate: "2026-12-22", pula: ["2026-12-20"] });
  assert.equal(R.ocorre(s, "2026-12-17"), false);
  assert.equal(R.ocorre(s, "2026-12-18"), true);
  assert.equal(R.ocorre(s, "2026-12-20"), false);
  assert.equal(R.ocorre(s, "2026-12-22"), true);
  assert.equal(R.ocorre(s, "2026-12-23"), false);
  assert.equal(R.ocorre(null, "2026-12-23"), false);
});

test("o primeiro dia de uma série de dias úteis criada no sábado é a segunda", () => {
  const s = serie({ freq: "weekdays" }, "2026-12-19");
  assert.equal(R.proxima(s, "2026-12-19"), "2026-12-21");
  assert.equal(R.proxima(s, "2026-12-15"), "2026-12-21"); // antes do começo, conta do começo
  const curta = serie({ freq: "week", dow: 1 }, "2026-12-15", { ate: "2026-12-20" });
  assert.equal(R.proxima(curta, "2026-12-15"), null); // acaba antes da primeira segunda
});

test("as contas de dia passam pelas trocas de horário de verão sem pular nem repetir", () => {
  assert.deepEqual(R.dias("2026-03-07", "2026-03-10"), ["2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"]);
  assert.deepEqual(R.dias("2026-10-31", "2026-11-02"), ["2026-10-31", "2026-11-01", "2026-11-02"]);
  assert.equal(R.somaDias("2026-03-08", 1), "2026-03-09");
  assert.equal(R.somaDias("2026-11-01", 1), "2026-11-02");
  assert.equal(R.somaDias("2026-12-31", 1), "2027-01-01");
  assert.equal(R.somaDias("2027-03-01", -1), "2027-02-28");
  assert.deepEqual(R.dias("2026-12-20", "2026-12-18"), []);
});

test("rótulos em inglês, com o ordinal certo", () => {
  assert.equal(R.rotulo(null), "Doesn't repeat");
  assert.equal(R.rotulo({ freq: "day" }), "Every day");
  assert.equal(R.rotulo({ freq: "weekdays" }), "Every weekday (Mon–Fri)");
  assert.equal(R.rotulo({ freq: "week", dow: 4 }), "Every week on Thursday");
  const mes = (d) => R.rotulo({ freq: "month", dom: d });
  assert.deepEqual(
    [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(mes),
    [1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map((d) => "Every month on the " + d + ({ 1: "st", 2: "nd", 3: "rd", 21: "st", 22: "nd", 23: "rd", 31: "st" }[d] || "th")),
  );
  assert.equal(R.rotuloCurto({ freq: "day" }), "Every day");
  assert.equal(R.rotuloCurto({ freq: "weekdays" }), "Weekdays");
  assert.equal(R.rotuloCurto({ freq: "week", dow: 1 }), "Every Monday");
  assert.equal(R.rotuloCurto({ freq: "month", dom: 2 }), "Monthly, 2nd");
});

test("a regra vai para o iCalendar do mesmo jeito que a agenda conta", () => {
  assert.equal(R.rrule({ freq: "day" }), "FREQ=DAILY");
  assert.equal(R.rrule({ freq: "weekdays" }), "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
  assert.equal(R.rrule({ freq: "week", dow: 0 }), "FREQ=WEEKLY;BYDAY=SU");
  assert.equal(R.rrule({ freq: "month", dom: 18 }), "FREQ=MONTHLY;BYMONTHDAY=18");
  assert.equal(R.rrule({ freq: "month", dom: 28 }), "FREQ=MONTHLY;BYMONTHDAY=28");
  assert.equal(R.rrule({ freq: "month", dom: 30 }), "FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1");
  assert.equal(R.rrule({ freq: "month", dom: 31 }), "FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1");
  assert.equal(R.rrule(null), "");
});
