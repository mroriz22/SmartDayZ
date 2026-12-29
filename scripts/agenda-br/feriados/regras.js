// Feriados da agenda BR: só contas, sem tela. Roda no navegador (bloco <script id="feriados">,
// posto por scripts/agenda-br.mjs) e nos testes. Datas são sempre "AAAA-MM-DD".
//
// `criar(base)` recebe a base compacta feita por scripts/agenda-br/feriados.mjs:
//   n: [[quando, nome]]                       feriados nacionais
//   e: { SP: { em, f: [[quando, nome, tipo]] } }   estados ("em": como se fala, ex. "na Bahia")
//   c: { SP: { Lins: { f: [[quando, nome, tipo]], p: { "-47": 2026 } } } }   cidades conferidas
//   l: { SP: "Adamantina|Adolfo|..." }        todas as cidades do IBGE, para a busca
// `quando` é "MM-DD" ou dias a partir da Páscoa (número). `tipo`: "" feriado certo, "n" não
// conferido, "m" feriado que o estado costuma passar para outro dia da semana, "a" feriado que só
// aparece no calendário do ano (o 4º campo): nos outros anos, falta conferir.
// `p` diz em que ano a prefeitura deu ponto facultativo no Carnaval (-47) e em Corpus Christi (60).
(function (raiz) {
  "use strict";
  const CARNAVAL = -47, CORPUS = 60;
  const FACULTATIVOS = [[CARNAVAL, "Carnaval"], [CORPUS, "Corpus Christi"]];

  function emUTC(ds) { const [a, m, d] = ds.split("-").map(Number); return new Date(Date.UTC(a, m - 1, d)); }
  function somaDias(ds, n) { const d = emUTC(ds); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function diaDaSemana(ds) { return emUTC(ds).getUTCDay(); }
  function diasEntre(a, b) { return Math.round((emUTC(b) - emUTC(a)) / 86400000); }

  // domingo de Páscoa (cálculo gregoriano de Meeus/Jones/Butcher)
  function pascoa(ano) {
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return ano + "-" + String(mes).padStart(2, "0") + "-" + String(dia).padStart(2, "0");
  }
  function dataEm(quando, ano) { return typeof quando === "number" ? somaDias(pascoa(ano), quando) : ano + "-" + quando; }
  function semAcento(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

  function criar(base) {
    let lista = null; // cidades prontas para a busca, montadas no primeiro uso
    function cidades() {
      if (lista) return lista;
      lista = [];
      Object.keys(base.l).forEach((uf) => base.l[uf].split("|").forEach((nome) => {
        lista.push({ nome, uf, chave: semAcento(nome), conferida: !!(base.c[uf] && base.c[uf][nome]) });
      }));
      return lista;
    }
    function existe(cid) { return !!(cid && base.l[cid.uf] && ("|" + base.l[cid.uf] + "|").includes("|" + cid.nome + "|")); }
    function conferida(cid) { return !!(cid && base.c[cid.uf] && base.c[cid.uf][cid.nome]); }

    // "lin", "sao paulo", "Lins SP", "Lins, SP": quem começa igual vem antes, e a UF no fim filtra
    function buscar(texto, limite) {
      let q = semAcento(texto), uf = null;
      const fim = / ([a-z]{2})$/.exec(q);
      if (fim && base.l[fim[1].toUpperCase()]) { uf = fim[1].toUpperCase(); q = q.slice(0, -3).trim(); }
      if (q.length < 2) return [];
      const nota = (c) => c.chave === q ? 0 : c.chave.startsWith(q) ? 1 : (" " + c.chave).includes(" " + q) ? 2 : 9;
      const achar = (semUf) => cidades().map((c) => ({ c, n: !semUf && uf && c.uf !== uf ? 9 : nota(c) })).filter((x) => x.n < 9);
      return achar(false)
        .sort((a, b) => a.n - b.n || (b.c.conferida - a.c.conferida) || a.c.chave.length - b.c.chave.length || (a.c.chave < b.c.chave ? -1 : 1))
        .slice(0, limite || 6).map((x) => ({ nome: x.c.nome, uf: x.c.uf, conferida: x.c.conferida }));
    }

    // Tudo o que pode mudar o dia da pessoa naquele ano, um por data. Feriado certo ganha do que
    // falta conferir; no mesmo grau, vale o país, depois o estado, depois a cidade.
    // Devolve [{ data, nome, tipo: "feriado" | "facultativo" | "aconferir", onde, motivo }].
    function doAno(cid, ano) {
      const mapa = {};
      const peso = { feriado: 0, facultativo: 1, aconferir: 2 };
      const por = (x) => { const ja = mapa[x.data]; if (!ja || peso[x.tipo] < peso[ja.tipo]) mapa[x.data] = x; };
      const est = (cid && base.e[cid.uf]) || { f: [] };
      const mun = conferida(cid) ? base.c[cid.uf][cid.nome] : null;
      base.n.forEach(([q, nome]) => por({ data: dataEm(q, ano), nome, tipo: "feriado", onde: "pais" }));
      if (!cid) return ordenar(mapa);
      const locais = (itens, onde) => itens.forEach(([q, nome, t, anoVisto]) => {
        const data = dataEm(q, ano), sem = diaDaSemana(data);
        // "m": no meio da semana o governo passa a folga para perto do fim de semana, por decreto do ano
        const falta = t === "n" || (t === "a" && anoVisto !== ano) || (t === "m" && sem >= 2 && sem <= 4);
        por(falta ? { data, nome, tipo: "aconferir", onde, motivo: t === "m" ? "muda" : t === "a" ? "feriadoOutroAno" : "cidade", anoVisto } : { data, nome, tipo: "feriado", onde });
      });
      locais(est.f, "estado");
      if (mun) locais(mun.f, "cidade");
      FACULTATIVOS.forEach(([q, nome]) => {
        const anoVisto = mun && mun.p && mun.p[q];
        if (anoVisto === ano) por({ data: dataEm(q, ano), nome, tipo: "facultativo", onde: "cidade" });
        else por({ data: dataEm(q, ano), nome, tipo: "aconferir", onde: "cidade", motivo: anoVisto ? "outroAno" : mun ? "semCalendario" : "cidade", anoVisto: anoVisto || undefined });
      });
      return ordenar(mapa);
    }
    function ordenar(mapa) { return Object.keys(mapa).sort().map((k) => mapa[k]); }

    const guardado = {};
    function anoDe(cid, ano) {
      const k = (cid ? cid.uf + "/" + cid.nome : "") + "/" + ano;
      return guardado[k] || (guardado[k] = doAno(cid, ano));
    }
    function doDia(cid, ds) { return anoDe(cid, +ds.slice(0, 4)).find((f) => f.data === ds) || null; }
    function entre(cid, de, ate) {
      let r = [];
      for (let a = +de.slice(0, 4); a <= +ate.slice(0, 4); a++) r = r.concat(anoDe(cid, a));
      return r.filter((f) => f.data >= de && f.data <= ate);
    }
    // próximo dia de trabalho: pula sábado, domingo, feriado certo e as folgas marcadas
    function proximoDiaDeTrabalho(cid, ds, folgas) {
      let d = ds;
      for (let i = 0; i < 40; i++) {
        d = somaDias(d, 1);
        const s = diaDaSemana(d), f = doDia(cid, d);
        if (s !== 0 && s !== 6 && !(f && f.tipo === "feriado") && !(folgas || []).includes(d)) return d;
      }
      return somaDias(ds, 1);
    }
    // dia que emenda com o feriado: segunda quando ele cai na terça, sexta quando cai na quinta
    function emenda(ds) { const s = diaDaSemana(ds); return s === 2 ? somaDias(ds, -1) : s === 4 ? somaDias(ds, 1) : null; }
    function noEstado(uf) { return (base.e[uf] && base.e[uf].em) || "no estado"; }

    return { buscar, existe, conferida, doAno: anoDe, doDia, entre, proximoDiaDeTrabalho, emenda, noEstado };
  }

  raiz.SmartFeriados = { criar, pascoa, somaDias, diaDaSemana, diasEntre };
})(typeof window !== "undefined" ? window : globalThis);
