#!/usr/bin/env node
/**
 * Gera a agenda em português da versão BR (public/agenda-br.html, servida em /br/app) a partir
 * da agenda em inglês (public/agenda.html, servida em /app). Assim as duas têm sempre as mesmas
 * funções: só o texto muda.
 *
 * O dicionário (scripts/agenda-br/dicionario.txt) é uma lista de pares de trechos exatos:
 *
 *   «« en
 *   <trecho em inglês, uma ou mais linhas, como está em agenda.html>
 *   «« pt
 *   <o mesmo trecho em português>
 *
 * Linhas que começam com «« # são comentários. Cada trecho em inglês é trocado em todas as
 * vezes que aparece, na ordem do arquivo.
 *
 * Uso:
 *   node scripts/agenda-br.mjs            gera o arquivo; trecho que não acha só vira aviso
 *                                         (roda no build e no dev: a agenda BR nunca falta)
 *   node scripts/agenda-br.mjs --conferir não grava nada; falha se algum trecho não acha mais
 *                                         o inglês (alguém mudou a agenda.html sem traduzir)
 *
 * Depois da tradução entra o aviso de feriados da cidade (scripts/agenda-br/feriados.mjs), que só
 * existe na versão BR. Se a agenda mudar e ele não achar o lugar de entrar, o build publica a
 * agenda sem o aviso e o --conferir falha.
 *
 * Mudou um texto em public/agenda.html? Rode com --conferir, ache o par que ficou sem casar e
 * atualize os dois lados dele. Texto novo em inglês que não está no dicionário aparece em
 * inglês na versão BR até ganhar o seu par.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { porFeriados } from "./agenda-br/feriados.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEM = join(RAIZ, "public/agenda.html");
const DESTINO = join(RAIZ, "public/agenda-br.html");
const DICIONARIO = join(RAIZ, "scripts/agenda-br/dicionario.txt");

/** Lê o dicionário: [{ en, pt, linha }], na ordem do arquivo. */
export function lerDicionario(texto) {
  const pares = [];
  let atual = null;
  let lado = null;
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  if (linhas.length && linhas[linhas.length - 1] === "") linhas.pop();
  linhas.forEach((l, i) => {
    if (l.startsWith("«« #")) return;
    if (l === "«« en") {
      if (atual) pares.push(atual);
      atual = { en: [], pt: [], linha: i + 1 };
      lado = "en";
      return;
    }
    if (l === "«« pt") {
      if (!atual || lado !== "en") throw new Error(`dicionário, linha ${i + 1}: «« pt sem «« en antes`);
      lado = "pt";
      return;
    }
    if (!atual) {
      if (l.trim() === "") return;
      throw new Error(`dicionário, linha ${i + 1}: texto fora de um par`);
    }
    atual[lado].push(l);
  });
  if (atual) pares.push(atual);
  return pares.map((p) => {
    if (!p.pt.length && !p.en.length) throw new Error(`dicionário, linha ${p.linha}: par vazio`);
    // uma linha em branco separa um par do outro no arquivo; não faz parte do trecho
    while (p.en.length && p.en[p.en.length - 1] === "") p.en.pop();
    while (p.pt.length && p.pt[p.pt.length - 1] === "") p.pt.pop();
    return { en: p.en.join("\n"), pt: p.pt.join("\n"), linha: p.linha };
  });
}

/** Aplica o dicionário. Devolve o HTML em português e os pares que não acharam o inglês. */
export function gerarAgendaBr(html, pares) {
  let saida = html;
  const semPar = [];
  for (const p of pares) {
    if (!p.en) continue;
    if (!saida.includes(p.en)) {
      semPar.push(p);
      continue;
    }
    saida = saida.split(p.en).join(p.pt);
  }
  return { saida, semPar };
}

function principal() {
  const conferir = process.argv.includes("--conferir");
  const pares = lerDicionario(readFileSync(DICIONARIO, "utf8"));
  const { saida, semPar } = gerarAgendaBr(readFileSync(ORIGEM, "utf8"), pares);
  for (const p of semPar) {
    const inicio = p.en.split("\n")[0].trim().slice(0, 100);
    console.warn(`[agenda-br] o par da linha ${p.linha} do dicionário não achou o inglês: ${inicio}`);
  }
  let final = saida;
  let semFeriados = "";
  try {
    final = porFeriados(saida);
  } catch (e) {
    semFeriados = e instanceof Error ? e.message : String(e);
    console.warn(`[agenda-br] o aviso de feriados ficou de fora: ${semFeriados}`);
  }
  if (conferir) {
    if (semPar.length) console.error(`[agenda-br] ${semPar.length} par(es) sem o inglês: atualize scripts/agenda-br/dicionario.txt`);
    if (semFeriados) console.error("[agenda-br] o aviso de feriados não entrou: acerte scripts/agenda-br/feriados.mjs");
    if (semPar.length || semFeriados) process.exit(1);
    console.log(`[agenda-br] ${pares.length} pares, todos casam`);
    return;
  }
  writeFileSync(DESTINO, final);
  console.log(`[agenda-br] public/agenda-br.html gerado (${pares.length} pares, ${semPar.length} sem casar)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal();
