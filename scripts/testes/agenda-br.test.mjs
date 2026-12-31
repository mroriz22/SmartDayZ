// Testes da agenda da versão BR (/br/app), gerada de public/agenda.html pelo dicionário em
// scripts/agenda-br/dicionario.txt. Rodar: node --test --no-warnings scripts/testes/agenda-br.test.mjs
process.env.TZ = "America/Sao_Paulo";

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarAgendaBr, lerDicionario } from "../agenda-br.mjs";
import { PRO_BR_CENTAVOS } from "../../src/lib/billing/preco-br.ts";

const en = readFileSync(new URL("../../public/agenda.html", import.meta.url), "utf8");
const pares = lerDicionario(readFileSync(new URL("../agenda-br/dicionario.txt", import.meta.url), "utf8"));
const { saida: br, semPar } = gerarAgendaBr(en, pares);

const repeticao = (html) => {
  const bloco = /<script id="repeticao">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(bloco, "a agenda precisa do bloco <script id=\"repeticao\">");
  const alvo = {};
  new Function("globalThis", bloco[1])(alvo);
  return alvo.SmartRepeat;
};

test("todo trecho do dicionário ainda acha o inglês na agenda", () => {
  assert.deepEqual(
    semPar.map((p) => `linha ${p.linha}: ${p.en.slice(0, 80)}`),
    [],
    "a agenda.html mudou: atualize esses pares (node scripts/agenda-br.mjs --conferir)",
  );
});

test("o dicionário lê pares de várias linhas e ignora comentários", () => {
  const lidos = lerDicionario("«« # nota\n«« en\num\ndois\n«« pt\nuno\ndos\n\n«« en\nb\n«« pt\nB\n");
  assert.deepEqual(
    lidos.map(({ en, pt }) => ({ en, pt })),
    [
      { en: "um\ndois", pt: "uno\ndos" },
      { en: "b", pt: "B" },
    ],
  );
  assert.throws(() => lerDicionario("solto\n"), /fora de um par/);
});

test("os ids da página são os mesmos nas duas línguas (o script acha tudo)", () => {
  const ids = (html) => [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(ids(br), ids(en));
});

test("classes, estilos e campos da página não mudam com a língua", () => {
  const lista = (html, atributo) => [...html.matchAll(new RegExp(`\\b${atributo}="([^"]*)"`, "g"))].map((m) => m[1]).sort();
  for (const atributo of ["class", "style", "for", "name", "type", "value"]) {
    assert.deepEqual(lista(br, atributo), lista(en, atributo), atributo);
  }
});

test("os scripts da agenda BR continuam válidos", () => {
  const scripts = [...br.matchAll(/<script(?: id="[^"]*")?>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 2);
  for (const codigo of scripts) assert.doesNotThrow(() => new Function(codigo));
});

test("a agenda BR aponta para a versão BR e pede tudo em português", () => {
  assert.match(br, /<html lang="pt-BR">/);
  assert.match(br, /href="\/manifest-br\.webmanifest"/);
  assert.match(br, /location\.href = "\/br\/esqueci-a-senha"/);
  assert.match(br, /Responda em português\./);
  assert.match(br, /JSON\.stringify\(Object\.assign\(\{ lingua: "pt" \}, payload\)\)/);
  assert.match(br, /\/api\/billing\/status\?lingua=pt/);
  assert.match(br, /const CTX_LABELS = \{\};/);
  for (const ingles of ["Reply in English", "/forgot-password", "No tasks yet", "Every week on ", " AM\""]) {
    assert.ok(!br.includes(ingles), `ainda em inglês: ${ingles}`);
  }
});

test("o preço escrito na cópia da agenda é o que o Pro cobra", () => {
  const escritos = [...br.matchAll(/R\$(?:\\u00a0| )(\d+,\d{2})\/mês/g)].map((m) => m[1]);
  assert.ok(escritos.length >= 1);
  for (const valor of escritos) assert.equal(valor, (PRO_BR_CENTAVOS / 100).toFixed(2).replace(".", ","));
});

test("a repetição da agenda BR cai nos mesmos dias que a da agenda em inglês", () => {
  const Ren = repeticao(en);
  const Rbr = repeticao(br);
  const regras = [{ freq: "day" }, { freq: "weekdays" }, { freq: "week", dow: 0 }, { freq: "week", dow: 3 }, { freq: "month", dom: 31 }];
  for (const regra of regras) {
    const s = { id: "s", tipo: "task", regra, de: "2026-12-01", ate: "2027-03-31", pula: ["2026-12-25"], modelo: {} };
    for (const ds of Ren.dias("2026-12-01", "2027-03-31")) assert.equal(Rbr.ocorre(s, ds), Ren.ocorre(s, ds), `${regra.freq} ${ds}`);
    assert.equal(Rbr.rrule(regra), Ren.rrule(regra));
  }
});

test("os rótulos de repetição saem em português", () => {
  const R = repeticao(br);
  assert.equal(R.rotulo(null), "Não se repete");
  assert.equal(R.rotulo({ freq: "day" }), "Todo dia");
  assert.equal(R.rotulo({ freq: "weekdays" }), "Dias úteis (seg a sex)");
  assert.equal(R.rotulo(R.regraDe("week", "2026-12-17")), "Toda semana, na quinta");
  assert.equal(R.rotulo(R.regraDe("week", "2026-12-20")), "Toda semana, no domingo");
  assert.equal(R.rotulo(R.regraDe("month", "2026-12-05")), "Todo mês, no dia 5");
  assert.equal(R.rotuloCurto(R.regraDe("week", "2026-12-19")), "Todo sábado");
  assert.equal(R.rotuloCurto(R.regraDe("week", "2026-12-15")), "Toda terça");
  assert.equal(R.rotuloCurto(R.regraDe("month", "2026-12-31")), "Todo dia 31");
  assert.equal(R.rotuloCurto({ freq: "weekdays" }), "Dias úteis");
});
