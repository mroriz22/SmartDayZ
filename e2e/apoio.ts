/**
 * Ajudantes do teste de ponta a ponta: contas, fotos, largura da tela e uma caixa de e-mail falsa.
 */
import { test as base, expect, type APIRequestContext, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { createServer } from "node:net";
import { mkdirSync } from "node:fs";
import path from "node:path";

export { expect };

export const SENHA = "senha-forte-123";

/**
 * Aviso de erro da página. O Next põe na tela um anunciador de rota com role="alert"
 * (vazio, para leitor de tela), então `getByRole("alert")` sozinho acha dois.
 */
export function aviso(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)');
}

/** Medição de anúncio e contador de jornada nunca saem do teste: não pode virar número falso no painel. */
const RASTREIO = /facebook\.(com|net)|google-analytics\.com|googletagmanager\.com|doubleclick\.net|lab2appz/;

async function bloquearRastreio(contexto: BrowserContext) {
  await contexto.route(RASTREIO, (r) => r.abort());
}

/** O `test` de todos os arquivos: igual ao do Playwright, já com a medição bloqueada. */
export const test = base.extend<{ semRastreio: void }>({
  semRastreio: [
    async ({ context }, seguir) => {
      await bloquearRastreio(context);
      await seguir();
    },
    { auto: true },
  ],
});

export function novoEmail(rotulo: string) {
  const sorte = Math.random().toString(36).slice(2, 7);
  return `e2e-${rotulo}-${Date.now()}-${sorte}@smartdayz.test`;
}

/** Espera a agenda (/app) terminar de abrir e de conferir a conta. */
export async function esperarAgenda(page: Page, logado: boolean) {
  await expect(page.locator("#todayStr")).not.toBeEmpty();
  if (logado) await expect(page.locator("#loginBtn")).toBeHidden();
  else await expect(page.locator("#loginBtn")).toBeVisible();
}

/**
 * Preenche o cadastro (já aberto em /login?modo=cadastro) e espera a agenda. Vindo do "Start free
 * trial" (?plano=pro), o botão é "Create account and continue" e a agenda abre com ?pro=assinar.
 */
export async function preencherCadastro(page: Page, email: string, nome = "Ana Test") {
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByLabel("What should we call you?").fill(nome);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: /^Create (free account|account and continue)$/ }).click();
  await page.waitForURL(/\/app(\?|$)/);
  await esperarAgenda(page, true);
}

export async function entrarPelaTela(page: Page, email: string, senha: string) {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to SmartDayZ" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** Cria a conta direto pela API do login (mais rápido, para testes que não são do cadastro). */
export async function criarContaPelaApi(request: APIRequestContext, base: string, email: string) {
  const r = await request.post("/api/auth/sign-up/email", {
    headers: { origin: base },
    data: { email, password: SENHA, name: "Ana Test" },
  });
  expect(r.ok(), `cadastro pela API respondeu ${r.status()}`).toBeTruthy();
}

/** Abre outro "aparelho": um navegador limpo com a mesma tela do projeto. */
export async function outroAparelho(browser: Browser, info: TestInfo) {
  const u = info.project.use;
  const contexto = await browser.newContext({
    baseURL: u.baseURL,
    viewport: u.viewport,
    isMobile: u.isMobile,
    hasTouch: u.hasTouch,
    userAgent: u.userAgent,
    deviceScaleFactor: u.deviceScaleFactor,
    locale: u.locale,
    timezoneId: u.timezoneId,
  });
  await bloquearRastreio(contexto);
  return contexto;
}

/** Nenhuma página pode passar da largura da tela (o celular rolaria para o lado). */
export async function semEstouro(page: Page) {
  const medida = await page.evaluate(() => ({
    largura: document.documentElement.scrollWidth,
    janela: window.innerWidth,
  }));
  expect(medida.largura, "a página passou da largura da tela").toBeLessThanOrEqual(medida.janela + 1);
}

/** Guarda uma foto da tela quando E2E_FOTOS aponta uma pasta (para revisar o visual). */
export async function foto(page: Page, info: TestInfo, nome: string, inteira = false) {
  const pasta = process.env.E2E_FOTOS;
  if (!pasta) return;
  mkdirSync(pasta, { recursive: true });
  await page.screenshot({ path: path.join(pasta, `${info.project.name}-${nome}.png`), fullPage: inteira });
}

export type Email = { para: string; assunto: string; texto: string; html: string };

/**
 * Caixa de e-mail falsa (SMTP sem TLS e sem senha) para o app mandar o link de troca de senha.
 * O app precisa subir com SMTP_HOST=127.0.0.1, SMTP_PORT=<porta> e SMTP_USER vazio.
 */
export async function abrirCaixaDeEmail(porta: number) {
  const recebidos: Email[] = [];
  const servidor = createServer((sock) => {
    sock.setEncoding("utf8");
    let buf = "";
    let emDados = false;
    let para = "";
    const responder = (linha: string) => sock.write(`${linha}\r\n`);
    responder("220 caixa-falsa.local ESMTP");
    sock.on("data", (pedaco: string) => {
      buf += pedaco;
      for (;;) {
        if (emDados) {
          const fim = buf.indexOf("\r\n.\r\n");
          if (fim < 0) return;
          recebidos.push(lerMensagem(para, buf.slice(0, fim)));
          buf = buf.slice(fim + 5);
          emDados = false;
          responder("250 ok");
          continue;
        }
        const i = buf.indexOf("\r\n");
        if (i < 0) return;
        const linha = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const comando = linha.slice(0, 4).toUpperCase();
        if (comando === "RCPT") para = /<([^>]+)>/.exec(linha)?.[1] ?? "";
        if (comando === "DATA") {
          emDados = true;
          responder("354 pode mandar");
        } else if (comando === "QUIT") {
          responder("221 tchau");
          sock.end();
        } else {
          responder("250 ok");
        }
      }
    });
    sock.on("error", () => {});
  });
  await new Promise<void>((ok, falha) => {
    servidor.once("error", falha);
    servidor.listen(porta, "127.0.0.1", () => ok());
  });
  return {
    recebidos,
    async esperar(para: string, ms = 20_000): Promise<Email> {
      const limite = Date.now() + ms;
      while (Date.now() < limite) {
        const achado = recebidos.find((m) => m.para === para);
        if (achado) return achado;
        await new Promise((r) => setTimeout(r, 200));
      }
      throw new Error(`nenhum e-mail chegou para ${para}`);
    },
    fechar: () => new Promise<void>((ok) => servidor.close(() => ok())),
  };
}

function lerMensagem(para: string, bruto: string): Email {
  const texto = bruto.replace(/\r\n\.\./g, "\r\n.");
  const assuntoB64 = /^Subject: =\?UTF-8\?B\?([^?]+)\?=/im.exec(texto)?.[1];
  const assunto = assuntoB64
    ? Buffer.from(assuntoB64, "base64").toString("utf8")
    : (/^Subject: (.*)$/im.exec(texto)?.[1] ?? "");
  const partes: Record<string, string> = {};
  const fronteira = /boundary="([^"]+)"/.exec(texto)?.[1];
  if (fronteira) {
    for (const parte of texto.split(`--${fronteira}`)) {
      const tipo = /Content-Type: (text\/(?:plain|html))/i.exec(parte)?.[1]?.toLowerCase();
      if (!tipo) continue;
      const corpo = parte.split("\r\n\r\n").slice(1).join("").replace(/\s+/g, "");
      partes[tipo] = Buffer.from(corpo, "base64").toString("utf8");
    }
  }
  return { para, assunto, texto: partes["text/plain"] ?? "", html: partes["text/html"] ?? "" };
}
