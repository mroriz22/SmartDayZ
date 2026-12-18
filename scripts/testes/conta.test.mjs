// Testes do envio de e-mail (SMTP sem biblioteca) e das mensagens da conta.
// Rodar: node --test --no-warnings scripts/testes/conta.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer as smtpServer } from "node:net";

const email = await import("../../src/lib/email.ts");
const mensagens = await import("../../src/lib/mensagens.ts");

// SMTP de mentira: EHLO, AUTH LOGIN, MAIL, RCPT, DATA, QUIT.
const recebidos = [];
let dados = "";
const smtp = smtpServer((sock) => {
  let estado = "ehlo";
  let resto = "";
  const responder = (t) => sock.write(`${t}\r\n`);
  responder("220 mentira ESMTP pronto");
  sock.on("data", (pedaco) => {
    resto += pedaco.toString("utf8");
    let i;
    while ((i = resto.indexOf("\r\n")) >= 0) {
      const linha = resto.slice(0, i);
      resto = resto.slice(i + 2);
      if (estado === "dados") {
        if (linha === ".") {
          estado = "fim-dados";
          responder("250 ok, entregue");
        } else dados += `${linha}\n`;
        continue;
      }
      recebidos.push(linha.startsWith("AUTH") || estado === "user" || estado === "senha" ? "(linha de autenticação)" : linha);
      if (linha.startsWith("EHLO")) {
        responder("250-mentira");
        responder("250 AUTH LOGIN");
      } else if (linha === "AUTH LOGIN") {
        estado = "user";
        responder("334 VXNlcm5hbWU6");
      } else if (estado === "user") {
        assert.equal(Buffer.from(linha, "base64").toString(), "lab2appz@gmail.com");
        estado = "senha";
        responder("334 UGFzc3dvcmQ6");
      } else if (estado === "senha") {
        assert.equal(Buffer.from(linha, "base64").toString(), "senha-de-app");
        estado = "pronto";
        responder("235 autenticado");
      } else if (linha.startsWith("MAIL FROM")) responder("250 ok");
      else if (linha.startsWith("RCPT TO")) responder("250 ok");
      else if (linha === "DATA") {
        estado = "dados";
        responder("354 pode mandar");
      } else if (linha === "QUIT") {
        responder("221 tchau");
        sock.end();
      } else responder("500 não entendi");
    }
  });
});
await new Promise((ok) => smtp.listen(0, "127.0.0.1", ok));
const porta = smtp.address().port;

test("sem SMTP_HOST, enviarEmail avisa que não tem SMTP", async () => {
  delete process.env.SMTP_HOST;
  await assert.rejects(
    email.enviarEmail({ para: "a@b.com", assunto: "x", html: "<p>x</p>", texto: "x" }),
    email.SemSmtp,
  );
});

test("manda pela conversa SMTP com login e a mensagem em base64 (assunto e corpo com acento)", async () => {
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = String(porta);
  process.env.SMTP_SECURE = "false";
  process.env.SMTP_USER = "lab2appz@gmail.com";
  process.env.SMTP_PASS = "senha-de-app";
  process.env.SMTP_FROM = "SmartDayZ <lab2appz@gmail.com>";
  const msg = mensagens.emailDeSenha("https://smartdayz.com/reset-password?token=abc");
  await email.enviarEmail({ para: "ana@x.com", ...msg });
  assert.ok(recebidos.includes("MAIL FROM:<lab2appz@gmail.com>"));
  assert.ok(recebidos.includes("RCPT TO:<ana@x.com>"));
  assert.match(dados, /^To: ana@x\.com$/m);
  assert.match(dados, /^Subject: =\?UTF-8\?B\?/m);
  assert.match(dados, /MIME-Version: 1\.0/);
  // o corpo HTML vem em base64: decodifica a parte HTML e confere o link
  const partes = dados.split(/\n--smartdayz-[^\n]*\n/);
  const html = partes.map((p) => p.split("\n\n")[1] ?? "").join("");
  const decodificado = Buffer.from(html.replace(/\s+/g, ""), "base64").toString("utf8");
  assert.match(decodificado, /https:\/\/smartdayz\.com\/reset-password\?token=abc/);
  assert.match(decodificado, /Made by Wanessa Ribeiro/);
});

test("mensagem de senha: link de uma hora e marca de Feito por", () => {
  const m = mensagens.emailDeSenha("https://smartdayz.com/reset-password?token=t");
  assert.match(m.texto, /valid for 1 hour/);
  assert.match(m.html, /background:#fb7915/);
  assert.match(m.html, /icons\/icon-192\.png/);
});

test("mensagem de Pro liberado tem o nome e o link da agenda", () => {
  const m = mensagens.emailProLiberado({ nome: "Ana Paula", app: "https://smartdayz.com/app" });
  assert.match(m.assunto, /Pro/);
  assert.match(m.texto, /Pro is on, Ana/);
  assert.match(m.texto, /https:\/\/smartdayz\.com\/app/);
});

test("e-mail de começo do teste: até quando, quanto custa depois e como cancelar sem pagar", () => {
  const m = mensagens.emailTesteComecou({
    nome: "Ana <b>Paula</b>", app: "https://smartdayz.com/app", fimDoTeste: "Friday, December 25, 2026", preco: "$7.99/month",
  });
  assert.equal(m.assunto, "Your SmartDayZ free trial has started");
  assert.match(m.texto, /On Friday, December 25, 2026, the trial ends and your card is charged \$7\.99\/month/);
  assert.match(m.texto, /Cancel before Friday, December 25, 2026 and you won't be charged/);
  assert.match(m.texto, /tap PRO at the top, and choose Cancel trial/);
  assert.match(m.html, /Your free trial is on, Ana/);
  assert.doesNotMatch(m.html, /<b>Paula/, "nome do cadastro vai escapado no HTML");
});

test("e-mail antes da primeira cobrança: data, valor e como cancelar; sem preço, texto sem valor", () => {
  const m = mensagens.emailTesteAcabando({ nome: "Ana Paula", app: "https://smartdayz.com/app", fimDoTeste: "Friday, December 25, 2026", preco: "$7.99/month" });
  assert.equal(m.assunto, "Your SmartDayZ free trial ends soon");
  assert.match(m.texto, /your free trial ends on Friday, December 25, 2026\. That day your card will be charged \$7\.99\/month/);
  assert.match(m.texto, /Want to keep Pro\? You don't need to do anything\./);
  assert.match(m.texto, /Cancel before Friday, December 25, 2026 and you won't be charged/);
  const semPreco = mensagens.emailTesteAcabando({ nome: "", app: "https://smartdayz.com/app", fimDoTeste: "Friday, December 25, 2026", preco: null });
  assert.match(semPreco.texto, /Hi there, .*charged the monthly Pro price/);
});

test("Pro liberado depois do teste fala da primeira cobrança", () => {
  const m = mensagens.emailProLiberado({ nome: "Ana", app: "https://smartdayz.com/app", depoisDoTeste: true });
  assert.match(m.texto, /Your free trial ended and your first payment went through/);
});

test.after(() => smtp.close());
