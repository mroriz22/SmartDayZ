/**
 * Ajudantes do teste de ponta a ponta: contas, fotos, largura da tela e uma caixa de e-mail falsa.
 */
import { test as base, expect, type APIRequestContext, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { createServer as servidorHttp } from "node:http";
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

/** Um IP de teste diferente a cada chamada (faixas de documentação), para os limites por IP. */
export function ipDeTeste() {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `198.51.${n()}.${n()}`;
}

/**
 * Cria a conta pela API dentro do navegador da página: o cookie da sessão fica na página, que já
 * abre a agenda logada. Cada cadastro sai de um IP de teste, para não esbarrar no limite do login.
 */
export async function criarContaNaPagina(page: Page, base: string, email: string) {
  const r = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: base, "x-forwarded-for": ipDeTeste() },
    data: { email, password: SENHA, name: "Ana Test" },
  });
  expect(r.ok(), `cadastro pela API respondeu ${r.status()}`).toBeTruthy();
}

/**
 * Cria a conta direto pela API do login (mais rápido, para testes que não são do cadastro).
 * Sai de um IP de teste, para vários cadastros seguidos não esbarrarem no limite do login.
 */
export async function criarContaPelaApi(request: APIRequestContext, base: string, email: string) {
  const r = await request.post("/api/auth/sign-up/email", {
    headers: { origin: base, "x-forwarded-for": ipDeTeste() },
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

/**
 * Gemini falso (só o generateContent) para testar a IA sem a chave de verdade. O app precisa subir
 * com GEMINI_API_KEY qualquer e GEMINI_API_URL=http://127.0.0.1:<porta> (scripts/e2e-local.sh faz).
 * O texto da tarefa decide a resposta: "[slow]" demora mais que o tempo máximo da rota (25 s),
 * "[empty]" volta sem texto e o resto volta "Fake answer: <primeira linha>".
 */
export async function abrirIaFalsa(porta: number) {
  const pedidos: { modelo: string; texto: string; sistema: string; comChave: boolean }[] = [];
  const servidor = servidorHttp((req, res) => {
    let corpo = "";
    req.setEncoding("utf8");
    req.on("data", (pedaco: string) => (corpo += pedaco));
    req.on("end", () => {
      let texto = "";
      let sistema = "";
      try {
        const json = JSON.parse(corpo);
        texto = json.contents?.[0]?.parts?.[0]?.text ?? "";
        sistema = json.system_instruction?.parts?.[0]?.text ?? "";
      } catch {}
      pedidos.push({
        modelo: /\/models\/([^:]+):generateContent/.exec(req.url ?? "")?.[1] ?? "",
        texto,
        sistema,
        comChave: !!req.headers["x-goog-api-key"],
      });
      const responder = (corpoResposta: unknown) => {
        if (res.destroyed || res.writableEnded) return;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(corpoResposta));
      };
      const primeira = texto.split("\n")[0] ?? "";
      if (texto.includes("[slow]")) {
        const espera = setTimeout(() => responder({ candidates: [{ content: { parts: [{ text: "too late" }] } }] }), 40_000);
        res.on("close", () => clearTimeout(espera));
      } else if (texto.includes("[empty]")) {
        responder({ candidates: [] });
      } else {
        responder({ candidates: [{ content: { parts: [{ text: `Fake answer: ${primeira}` }] } }] });
      }
    });
  });
  await new Promise<void>((ok, falha) => {
    servidor.once("error", falha);
    servidor.listen(porta, "127.0.0.1", () => ok());
  });
  return {
    pedidos,
    fechar: () =>
      new Promise<void>((ok) => {
        servidor.closeAllConnections();
        servidor.close(() => ok());
      }),
  };
}
