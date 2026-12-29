// Testes do aviso de feriados da agenda BR (scripts/agenda-br/feriados*).
// Rodar: node --test --no-warnings scripts/testes/feriados.test.mjs
process.env.TZ = "America/Sao_Paulo";

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarAgendaBr, lerDicionario } from "../agenda-br.mjs";
import { compactar, lerFeriados, porFeriados } from "../agenda-br/feriados.mjs";

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const alvo = {};
new Function("globalThis", ler("../agenda-br/feriados/regras.js"))(alvo);
const F = alvo.SmartFeriados;
const dados = JSON.parse(ler("../agenda-br/feriados/dados.json"));
const cidades = JSON.parse(ler("../agenda-br/feriados/cidades.json"));
const base = F.criar(lerFeriados());

const cidade = (nome, uf) => ({ nome, uf });
const LINS = cidade("Lins", "SP");
const SAO_PAULO = cidade("São Paulo", "SP");
const RIO = cidade("Rio de Janeiro", "RJ");
const dia = (cid, ds) => {
  const f = base.doDia(cid, ds);
  return f && `${f.nome}: ${f.tipo}, ${f.onde}${f.motivo ? `, ${f.motivo}` : ""}`;
};

test("Páscoa, Carnaval e Corpus Christi caem nos dias certos", () => {
  assert.equal(F.pascoa(2026), "2026-04-05");
  assert.equal(F.pascoa(2027), "2027-03-28");
  assert.equal(F.pascoa(2028), "2028-04-16");
  assert.equal(F.somaDias(F.pascoa(2027), -47), "2027-02-09");
  assert.equal(F.somaDias(F.pascoa(2027), 60), "2027-05-27");
  assert.equal(F.diaDaSemana("2027-02-09"), 2);
  assert.equal(F.diasEntre("2026-12-30", "2027-01-06"), 7);
});

test("os feriados do país valem em qualquer cidade, conferida ou não", () => {
  const nacionais = ["01-01", "03-26", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].map((d) => `2027-${d}`);
  for (const cid of [LINS, SAO_PAULO, cidade("Adamantina", "SP"), cidade("Brasília", "DF")]) {
    const certos = base.doAno(cid, 2027).filter((f) => f.onde === "pais").map((f) => f.data);
    assert.deepEqual(certos, nacionais, cid.nome);
  }
});

test("Lins em 2027: o aniversário e o feriado do estado são certos; o que muda por decreto fica por conferir", () => {
  assert.equal(dia(LINS, "2027-02-09"), "Carnaval: aconferir, cidade, feriadoOutroAno");
  assert.equal(base.doDia(LINS, "2027-02-09").anoVisto, 2026);
  assert.equal(dia(LINS, "2027-05-27"), "Corpus Christi: aconferir, cidade, feriadoOutroAno");
  assert.equal(dia(LINS, "2027-07-09"), "Revolução de 1932: feriado, estado");
  assert.equal(dia(LINS, "2027-04-21"), "Tiradentes: feriado, pais");
  // no ano do decreto que a gente leu, é feriado
  assert.equal(dia(LINS, "2026-02-17"), "Carnaval: feriado, cidade");
});

test("Carnaval de 2027 em cada lugar: feriado só onde a lei diz", () => {
  const CARNAVAL = "2027-02-09";
  assert.equal(dia(RIO, CARNAVAL), "Carnaval: feriado, estado");
  assert.equal(dia(cidade("Niterói", "RJ"), CARNAVAL), "Carnaval: feriado, estado");
  assert.equal(dia(cidade("Manaus", "AM"), CARNAVAL), "Carnaval: feriado, cidade");
  for (const cid of [SAO_PAULO, cidade("Curitiba", "PR"), cidade("Jundiaí", "SP"), cidade("Natal", "RN"), cidade("São Luís", "MA")]) {
    assert.equal(dia(cid, CARNAVAL), "Carnaval: facultativo, cidade", cid.nome);
  }
  assert.equal(dia(cidade("Belo Horizonte", "MG"), CARNAVAL), "Carnaval: aconferir, cidade, outroAno");
  assert.equal(dia(cidade("Recife", "PE"), CARNAVAL), "Carnaval: aconferir, cidade, semCalendario");
  assert.equal(dia(cidade("Adamantina", "SP"), CARNAVAL), "Carnaval: aconferir, cidade, cidade");
});

test("nenhuma cidade ganha Carnaval como feriado certo sem lei: só RJ e Manaus", () => {
  const certos = [];
  for (const [uf, nomes] of Object.entries(cidades)) {
    if (uf === "RJ") continue;
    for (const nome of nomes.split("|")) if (base.doDia({ nome, uf }, "2027-02-09").tipo === "feriado") certos.push(`${nome}/${uf}`);
  }
  assert.deepEqual(certos, ["Manaus/AM"]);
});

test("Corpus Christi: feriado onde é lei, facultativo onde a prefeitura diz, por conferir no resto", () => {
  assert.equal(dia(SAO_PAULO, "2027-05-27"), "Corpus Christi: feriado, cidade");
  assert.equal(dia(cidade("São Luís", "MA"), "2027-05-27"), "Corpus Christi: facultativo, cidade");
  assert.equal(dia(cidade("Campo Grande", "MS"), "2027-05-27"), "Corpus Christi: aconferir, cidade, outroAno");
  assert.equal(dia(cidade("Montes Claros", "MG"), "2027-05-27"), "Corpus Christi: aconferir, cidade, cidade");
});

test("no Acre, feriado do estado no meio da semana fica com o dia a confirmar", () => {
  const ac = cidade("Rio Branco", "AC");
  assert.equal(F.diaDaSemana("2027-01-20"), 3);
  assert.equal(dia(ac, "2027-01-20"), "Dia do Católico: aconferir, estado, muda");
  assert.equal(F.diaDaSemana("2027-03-08"), 1);
  assert.equal(dia(ac, "2027-03-08"), "Dia Internacional da Mulher: feriado, estado");
  assert.equal(dia(ac, "2027-06-15"), "Aniversário do Acre: feriado, estado");
});

test("um dia tem um feriado só, em ordem, e o certo ganha do que falta conferir", () => {
  for (const cid of [LINS, RIO, cidade("Rio Branco", "AC"), cidade("Vila Velha", "ES")]) {
    for (const ano of [2026, 2027, 2028]) {
      const datas = base.doAno(cid, ano).map((f) => f.data);
      assert.deepEqual(datas, [...new Set(datas)].sort());
      assert.ok(datas.every((d) => d.startsWith(`${ano}-`)));
    }
  }
  // Rio: Corpus Christi é lei do estado; São Jorge está no estado e na cidade
  assert.equal(dia(RIO, "2027-05-27"), "Corpus Christi: feriado, estado");
  assert.equal(dia(RIO, "2027-04-23"), "São Jorge: feriado, estado");
});

test("a janela de uma semana atravessa a virada do ano", () => {
  assert.deepEqual(base.entre(LINS, "2026-12-28", "2027-01-04").map((f) => f.data), ["2027-01-01"]);
  assert.deepEqual(base.entre(LINS, "2027-02-01", "2027-02-08"), []);
  assert.deepEqual(base.entre(LINS, "2027-02-02", "2027-02-09").map((f) => f.nome), ["Carnaval"]);
});

test("próximo dia de trabalho pula fim de semana, feriado certo e folga marcada", () => {
  assert.equal(base.proximoDiaDeTrabalho(LINS, "2027-02-09", []), "2027-02-10");
  assert.equal(base.proximoDiaDeTrabalho(LINS, "2027-03-26", []), "2027-03-29"); // Sexta-feira Santa
  assert.equal(base.proximoDiaDeTrabalho(LINS, "2027-04-20", []), "2027-04-22"); // Tiradentes
  assert.equal(base.proximoDiaDeTrabalho(LINS, "2027-02-09", ["2027-02-10"]), "2027-02-11");
  // o que falta conferir não empurra nada
  assert.equal(base.proximoDiaDeTrabalho(LINS, "2027-02-08", []), "2027-02-09");
});

test("emenda: segunda quando o feriado é na terça, sexta quando é na quinta", () => {
  assert.equal(F.criar(lerFeriados()).emenda("2027-02-09"), "2027-02-08");
  assert.equal(base.emenda("2027-05-27"), "2027-05-28");
  assert.equal(base.emenda("2027-04-21"), null);
});

test("a busca acha com e sem acento, com a UF e põe a cidade certa na frente", () => {
  const nomes = (t) => base.buscar(t, 6).map((c) => `${c.nome}/${c.uf}`);
  assert.equal(nomes("lins")[0], "Lins/SP");
  assert.equal(nomes("Lins, SP")[0], "Lins/SP");
  assert.equal(nomes("sao paulo")[0], "São Paulo/SP");
  assert.equal(nomes("SÃO PAU")[0], "São Paulo/SP");
  assert.equal(nomes("santa luzia pb")[0], "Santa Luzia/PB");
  assert.equal(nomes("rio de ja")[0], "Rio de Janeiro/RJ");
  assert.equal(nomes("brasilia")[0], "Brasília/DF");
  assert.deepEqual(nomes("l"), []);
  assert.deepEqual(nomes(""), []);
  assert.deepEqual(nomes("cidade que nao existe"), []);
  assert.ok(nomes("santa").length <= 6);
});

test("cidade desconhecida ou apagada não quebra as contas", () => {
  assert.equal(base.existe(cidade("Atlântida", "SP")), false);
  assert.equal(base.existe(null), false);
  assert.equal(base.conferida(cidade("Adamantina", "SP")), false);
  assert.equal(base.doDia(null, "2027-12-25").nome, "Natal");
  assert.equal(base.doDia(cidade("Atlântida", "ZZ"), "2027-12-25").nome, "Natal");
});

test("a lista de cidades está inteira e toda cidade conferida existe nela", () => {
  assert.equal(Object.keys(cidades).length, 27);
  const total = Object.values(cidades).reduce((n, l) => n + l.split("|").length, 0);
  assert.ok(total >= 5570, `só ${total} cidades`);
  for (const c of dados.cidades) assert.ok(base.existe(c), `${c.nome}/${c.uf}`);
  assert.ok(dados.cidades.length >= 95);
});

test("toda data tem de onde saiu e um formato que as contas entendem", () => {
  const conferir = (f, onde) => {
    const q = f.quando;
    assert.ok(typeof q === "number" ? Number.isInteger(q) && q >= -60 && q <= 70 : /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(q), `${onde}: ${q}`);
    assert.ok(f.nome && f.nome.trim() === f.nome, `${onde}: nome`);
    assert.ok([undefined, "aconferir", "muda", "anual"].includes(f.situacao), `${onde}: ${f.situacao}`);
    if (f.situacao === "anual") assert.ok(Number.isInteger(f.ano), `${onde}: falta o ano`);
    if (f.situacao !== "aconferir") assert.ok(f.norma, `${onde}, ${f.nome}: falta a norma`);
  };
  dados.nacionais.forEach((f) => conferir(f, "país"));
  for (const [uf, e] of Object.entries(dados.estados)) e.feriados.forEach((f) => conferir(f, uf));
  for (const c of dados.cidades) {
    c.feriados.forEach((f) => conferir(f, `${c.nome}/${c.uf}`));
    for (const p of c.facultativos || []) {
      assert.ok([-47, 60].includes(p.quando) && Number.isInteger(p.ano) && p.norma && /^https?:/.test(p.url), `${c.nome}/${c.uf}`);
    }
  }
});

test("a base da página é curta e não leva a norma nem o endereço", () => {
  const curta = JSON.stringify(compactar(dados, cidades));
  assert.ok(!curta.includes("http"));
  assert.ok(!/Decreto|Lei nº/.test(curta));
  assert.ok(curta.length < 110_000, `${curta.length} letras`);
});

// ---- a página ----
const en = ler("../../public/agenda.html");
const pares = lerDicionario(ler("../agenda-br/dicionario.txt"));
const semAviso = gerarAgendaBr(en, pares).saida;
const br = porFeriados(semAviso);

test("a agenda em inglês não leva nada do aviso de feriados", () => {
  assert.ok(!/feriado|SmartFeriados|ferCartao/i.test(en));
});

test("o aviso só acrescenta: tirando os três trechos, a agenda BR é a mesma de antes", () => {
  const sobra = br
    .replace(/<script id="feriados">[\s\S]*?<\/script>\n/, "")
    .replace(ler("../agenda-br/feriados/aviso.css"), "")
    .replace(ler("../agenda-br/feriados/aviso.js"), "")
    .replace("\n\n  render();\n})();", "\n  render();\n})();");
  assert.equal(sobra.length, semAviso.length);
  assert.equal(sobra, semAviso);
});

test("os scripts da agenda BR com o aviso são válidos", () => {
  const scripts = [...br.matchAll(/<script(?: id="[^"]*")?>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 3);
  for (const codigo of scripts) assert.doesNotThrow(() => new Function(codigo));
});

test("se a agenda mudar e o aviso não achar o lugar, falha em vez de entrar torto", () => {
  assert.throws(() => porFeriados(semAviso.replace('<script id="repeticao">', '<script id="outro">')), /a agenda mudou/);
});

test("nenhum texto do aviso leva travessão nem pede a localização do aparelho", () => {
  const tela = ler("../agenda-br/feriados/aviso.js");
  assert.ok(!tela.includes("—"));
  assert.ok(!/geolocation/.test(br));
});
