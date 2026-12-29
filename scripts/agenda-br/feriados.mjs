/**
 * Põe o aviso de feriados na agenda BR (public/agenda-br.html). A agenda em inglês não muda: o
 * trecho só entra depois da tradução, em scripts/agenda-br.mjs. Ver docs/feriados-br.md.
 *
 *   feriados/dados.json     as datas, cada uma com a norma de onde saiu
 *   feriados/cidades.json   nomes das cidades do IBGE, para a busca
 *   feriados/regras.js      as contas (Páscoa, próximo feriado, busca)
 *   feriados/aviso.js       a tela, dentro do script da agenda
 *   feriados/aviso.css      o visual
 */
import { readFileSync } from "node:fs";

const ler = (nome) => readFileSync(new URL(`./feriados/${nome}`, import.meta.url), "utf8");
const TIPO = { aconferir: "n", muda: "m", anual: "a" };

/** Só o que a tela usa, bem curto: a norma e o endereço ficam no dados.json. */
export function compactar(dados, cidades) {
  const curto = (f) => [f.quando, f.nome, ...(f.situacao ? [TIPO[f.situacao]] : []), ...(f.ano ? [f.ano] : [])];
  const e = {};
  for (const [uf, est] of Object.entries(dados.estados)) e[uf] = { em: est.em, f: est.feriados.map(curto) };
  const c = {};
  for (const cid of dados.cidades) {
    const p = Object.fromEntries((cid.facultativos || []).map((x) => [String(x.quando), x.ano]));
    (c[cid.uf] ||= {})[cid.nome] = Object.keys(p).length ? { f: cid.feriados.map(curto), p } : { f: cid.feriados.map(curto) };
  }
  return { n: dados.nacionais.map(curto), e, c, l: cidades };
}

export function lerFeriados() {
  return compactar(JSON.parse(ler("dados.json")), JSON.parse(ler("cidades.json")));
}

/** Troca `ancora`, que precisa aparecer uma vez só, por ela mesma com o trecho ao lado. */
function encaixar(html, ancora, novo) {
  const partes = html.split(ancora);
  if (partes.length !== 2) throw new Error(`a agenda mudou: "${ancora.trim().slice(0, 60)}" aparece ${partes.length - 1} vez(es), e devia ser uma`);
  return partes[0] + novo + partes[1];
}

export function porFeriados(html) {
  // "<" escapado: nenhum nome de cidade fecha o <script> por acidente
  const base = JSON.stringify(lerFeriados()).replace(/</g, "\\u003c");
  const contas = `<script id="feriados">\n${ler("regras.js")}window.SmartFeriados.base = window.SmartFeriados.criar(${base});\n</script>\n`;
  const FIM = "\n  render();\n})();\n</script>";
  const COMECO = '\n<script id="repeticao">';
  const ESTILO = "\n</style>\n</head>";
  let saida = encaixar(html, ESTILO, `\n${ler("aviso.css")}</style>\n</head>`);
  saida = encaixar(saida, COMECO, `\n${contas}${COMECO.slice(1)}`);
  return encaixar(saida, FIM, `\n${ler("aviso.js")}${FIM}`);
}
