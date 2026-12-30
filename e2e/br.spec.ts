/**
 * Versão BR (smartdayz.com/br): as páginas abrem em português, com preço em reais, a agenda
 * em português em /br/app (a mesma agenda do inglês, gerada pelo dicionário), o cadastro leva
 * à agenda BR, a IA responde em português e o e-mail de senha sai em português.
 */
import type { Page } from "@playwright/test";
import {
  SENHA,
  abrirCaixaDeEmail,
  abrirIaFalsa,
  expect,
  foto,
  ipDeTeste,
  novoEmail,
  semEstouro,
  test,
  criarContaPelaApi,
} from "./apoio";

const PAGINAS = [
  { caminho: "/br", nome: "home", titulo: "Seu dia" },
  { caminho: "/br/precos", nome: "precos", titulo: "Um plano, o seu dia inteiro no lugar" },
  { caminho: "/br/login", nome: "login", titulo: "Entrar no SmartDayZ" },
  { caminho: "/br/login?modo=cadastro", nome: "cadastro", titulo: "Crie sua conta" },
  { caminho: "/br/esqueci-a-senha", nome: "esqueci", titulo: "Esqueceu a senha?" },
  { caminho: "/br/termos", nome: "termos", titulo: "Termos de uso" },
  { caminho: "/br/privacidade", nome: "privacidade", titulo: "Política de privacidade" },
  { caminho: "/br/quiz", nome: "quiz", titulo: "Seu dia, com direção." },
  { caminho: "/br/estudos", nome: "estudos", titulo: "Os estudos por trás do SmartDayZ" },
  { caminho: "/br/links", nome: "links", titulo: "Seu dia," },
];

/** Preço em dólar ("$9", "US$ 9"), sem pegar o "R$" do real. */
const DOLAR = /(^|[^R])\$\s?\d/;

for (const p of PAGINAS) {
  test(`${p.caminho} abre em português e cabe na tela`, async ({ page }, info) => {
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(e.message));
    const resposta = await page.goto(p.caminho);
    expect(resposta?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { level: 1 }).first()).toContainText(p.titulo);
    expect(await page.locator("body").innerText()).not.toMatch(DOLAR);
    await semEstouro(page);
    await foto(page, info, `br-${p.nome}`, true);
    expect(erros, "erro de JavaScript na página").toEqual([]);
  });
}

test("o preço da versão BR é em reais e a chamada leva ao quiz", async ({ page }) => {
  await page.goto("/br/precos");
  await expect(page.locator("body")).toContainText("R$ 19,90");
  await page.goto("/br");
  await page.getByRole("link", { name: "Começar a organizar" }).first().click();
  await expect(page).toHaveURL(/\/br\/quiz$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Seu dia, com direção.");
});

test("o rodapé da versão BR volta para o inglês", async ({ page }) => {
  await page.goto("/br");
  await page.getByRole("link", { name: "English version" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("endereços em inglês dentro de /br levam aos nomes em português", async ({ page }) => {
  const trocas: Array<[string, RegExp]> = [
    ["/br/pricing", /\/br\/precos$/],
    ["/br/terms", /\/br\/termos$/],
    ["/br/privacy", /\/br\/privacidade$/],
  ];
  for (const [velho, novo] of trocas) {
    await page.goto(velho);
    await expect(page, `${velho} deveria levar a ${novo}`).toHaveURL(novo);
  }
});

test("endereço que não existe dentro de /br mostra a 404 em português", async ({ page }) => {
  const resposta = await page.goto("/br/pagina-que-nao-existe");
  expect(resposta?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Esta página não existe");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

/** Espera a agenda BR terminar de abrir e de conferir a conta. */
async function esperarAgendaBr(page: Page, logado: boolean) {
  await expect(page.locator("#todayStr")).not.toBeEmpty();
  if (logado) await expect(page.locator("#loginBtn")).toBeHidden();
  else await expect(page.locator("#loginBtn")).toHaveText("Entrar");
}

test("a agenda BR abre em português e cria uma tarefa que se repete", async ({ page }, info) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  const resposta = await page.goto("/br/app");
  expect(resposta?.status()).toBe(200);
  await esperarAgendaBr(page, false);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest-br.webmanifest");
  await expect(page.locator(".stats")).toContainText("compromissos hoje");
  await expect(page.locator(".peak-rot").first()).toHaveText(/^\d+h–\d+h$/);

  const tarefa = "Tomar vitaminas";
  await page.locator("#addTaskBtn").click();
  await expect(page.locator("#overlay")).toHaveClass(/open/);
  await expect(page.locator("label[for='tkTitle']")).toHaveText("O que precisa fazer");
  await page.locator("#tkTitle").fill(tarefa);
  await page.locator("#tkTime").fill("08:00");
  await page.locator("#tkRep").selectOption("day");
  await expect(page.locator("#tkRepHint")).toHaveText("Cada uma vence no próprio dia.");
  await semEstouro(page);
  await foto(page, info, "br-agenda-1-tarefa");
  await page.locator("#saveBtn").click();
  await expect(page.locator("#overlay")).not.toHaveClass(/open/);
  await expect(page.locator("#toast")).toContainText(`“${tarefa}” se repete todo dia`);
  const item = page.locator("#taskList .task", { hasText: tarefa });
  await expect(item).toHaveCount(1);
  await expect(item.getByRole("img", { name: "Se repete todo dia" })).toBeVisible();
  await semEstouro(page);
  await foto(page, info, "br-agenda-2-lista", true);

  await test.step("a agenda em inglês, no mesmo aparelho, mostra a mesma tarefa", async () => {
    await page.goto("/app");
    await expect(page.locator("#todayStr")).not.toBeEmpty();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("#taskList .task", { hasText: tarefa })).toHaveCount(1);
  });
  expect(erros, "erro de JavaScript na agenda").toEqual([]);
});

test("o cadastro pela versão BR leva à agenda BR com a conta em português", async ({ page }, info) => {
  const email = novoEmail(`br-${info.project.name}`);
  await page.goto("/br/login?modo=cadastro");
  await expect(page.getByText("A conta grátis guarda a sua agenda")).toBeVisible();
  await page.getByLabel("Como podemos te chamar?").fill("Ana Teste");
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA);
  await page.getByRole("button", { name: "Criar conta grátis" }).click();
  await page.waitForURL("**/br/app");
  await esperarAgendaBr(page, true);

  // a conta nova é grátis: sem o selo PRO. Quem veio de "Começar o teste grátis" cai na oferta aberta.
  await expect(page.locator("#proBadge")).toBeHidden();
  await page.goto("/br/app?pro=assinar");
  await esperarAgendaBr(page, true);
  await expect(page.locator("#paywallOverlay")).toHaveClass(/open/);
  // a versão BR cobra em real pelo Asaas (falso no teste), nunca pela cobrança em dólar
  const status = await (await page.request.get("/api/billing/status?lingua=pt")).json();
  expect(status.configurado).toBe(true);
  expect(status.preco).toBe("R$ 19,90/mês");
  // conta nova da versão BR: sem o teste antigo sem cartão, com os 7 dias pelo Checkout
  expect(status.ativo).toBe(false);
  expect(status.diasDeTeste).toBe(7);
  const eu = await (await page.request.get("/api/factory/me")).json();
  expect(JSON.stringify(eu)).not.toContain('"status":"trial"');
  await expect(page.locator("#pwSubscribe")).toHaveText("Começar 7 dias grátis");
  await expect(page.locator("#pwOferta")).toContainText("Pede o cartão. R$ 19,90/mês depois do teste");
  await expect(page.locator("#pwOferta")).toContainText("é só o cadastro do cartão, e hoje nada é cobrado");
  await semEstouro(page);
  await foto(page, info, "br-conta");
});

const portaSmtp = Number(process.env.E2E_SMTP_PORT || 0);
const portaAsaas = Number(process.env.E2E_ASAAS_PORT || 0);
const tokenAsaas = process.env.E2E_ASAAS_TOKEN || "";

test.describe("Pro na versão BR pelo Asaas", () => {
  test.skip(!portaAsaas || !portaSmtp, "precisa do Asaas falso (E2E_ASAAS_PORT) e da caixa de e-mail (E2E_SMTP_PORT)");

  let caixa: Awaited<ReturnType<typeof abrirCaixaDeEmail>>;
  test.beforeAll(async () => {
    caixa = await abrirCaixaDeEmail(portaSmtp);
  });
  test.afterAll(async () => {
    await caixa?.fechar();
  });

  const asaas = (caminho: string, corpo?: unknown) =>
    fetch(`http://127.0.0.1:${portaAsaas}${caminho}`, {
      method: corpo ? "POST" : "GET",
      headers: { "content-type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
    }).then((r) => r.json());

  test("assina no cartão, o aviso do roteador libera o Pro, e cancelar apaga a assinatura", async ({ page, request }, info) => {
    const email = novoEmail(`br-asaas-${info.project.name}`);
    await criarContaPelaApi(request, String(info.project.use.baseURL), email);
    await page.goto("/br/login");
    await page.getByLabel("E-mail", { exact: true }).fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(SENHA);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL("**/br/app");
    await esperarAgendaBr(page, true);

    // O botão de assinar abre o Checkout do Asaas (aqui, o link do Asaas falso não abre: fica na rota).
    await page.route("https://sandbox.asaas.test/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>Asaas</p>" }));
    const checkout = await page.request.post("/api/billing/checkout", { data: { lingua: "pt" } });
    expect(checkout.status()).toBe(200);
    const { url } = await checkout.json();
    expect(url).toMatch(/^https:\/\/sandbox\.asaas\.test\/checkoutSession\/show\?id=chk_/);
    const chk = new URL(url).searchParams.get("id")!;
    const estado = await asaas("/_teste/estado");
    const pedido = estado.checkouts[chk];
    expect(pedido.billingTypes).toEqual(["CREDIT_CARD"]);
    expect(pedido.chargeTypes).toEqual(["RECURRENT"]);
    expect(pedido.items[0].value).toBe(19.9);
    expect(pedido.callback.successUrl).toMatch(/\/br\/app\?pro=(ok|teste)$/);

    // A pessoa paga no Asaas: a assinatura nasce sem referência, ligada pelo checkoutSession.
    const sub = `sub_e2e_${info.project.name}_${Date.now()}`;
    const pay = `pay_e2e_${info.project.name}_${Date.now()}`;
    const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    await asaas("/_teste/pagamento", { id: pay, subscription: sub, checkoutSession: chk, status: "CONFIRMED", dueDate: hoje, value: 19.9 });
    const avisar = (corpo: unknown, token = tokenAsaas) =>
      page.request.post("/api/billing/webhook/asaas", { headers: { "asaas-access-token": token }, data: corpo });
    expect((await avisar({ id: `evt_${sub}_x`, event: "PAYMENT_CONFIRMED", payment: { id: pay } }, "token-errado")).status()).toBe(401);
    expect((await avisar({ id: `evt_${sub}_1`, event: "SUBSCRIPTION_CREATED", subscription: { id: sub, checkoutSession: chk } })).status()).toBe(200);
    const pago = await avisar({
      id: `evt_${sub}_2`,
      event: "PAYMENT_CONFIRMED",
      payment: { id: pay, subscription: sub, checkoutSession: chk, status: "CONFIRMED", dueDate: hoje },
    });
    expect((await pago.json()).resultados).toEqual(["processado"]);
    const depois = await asaas("/_teste/estado");
    expect(depois.assinaturas[sub]?.externalReference, "a assinatura ganha a referência do app").toMatch(/^smartdayz:/);
    // de outro app da mesma conta: 200 sem mexer em nada
    const outro = await avisar({ id: `evt_${sub}_3`, event: "PAYMENT_CONFIRMED", payment: { id: "pay_outro", externalReference: "printsaas:1" } });
    expect((await outro.json()).resultados).toEqual([]);

    const m = await caixa.esperar(email);
    expect(m.assunto).toBe("Seu SmartDayZ Pro está ativo");
    expect(m.texto).toContain("/br/app");

    const status = await (await page.request.get("/api/billing/status?lingua=pt")).json();
    expect(status.ativo).toBe(true);
    expect(status.renovaAutomatico).toBe(true);

    // A conta na agenda BR mostra a renovação em português e cancela no Asaas.
    await page.reload();
    await esperarAgendaBr(page, true);
    await page.locator("#proBadge").click();
    await expect(page.locator("#paywallOverlay")).toHaveClass(/open/);
    await expect(page.locator("#proAte")).toContainText("O plano renova em");
    await expect(page.locator("#proAte")).toContainText("R$ 19,90/mês");
    page.once("dialog", (d) => d.accept());
    await page.locator("#proCancelar").click();
    await expect(page.locator("#pwMsg")).toContainText("Renovação cancelada");
    expect((await asaas("/_teste/estado")).apagadas).toContain(sub);
    await semEstouro(page);
    await foto(page, info, "br-asaas-cancelado");
  });
});

const portaIa = Number(process.env.E2E_IA_PORT || 0);

test.describe("IA em português na agenda BR", () => {
  test.skip(!portaIa, "precisa de E2E_IA_PORT e do app com ANTHROPIC_BASE_URL nessa porta");

  let ia: Awaited<ReturnType<typeof abrirIaFalsa>>;
  test.beforeAll(async () => {
    ia = await abrirIaFalsa(portaIa);
  });
  test.afterAll(async () => {
    await ia?.fechar();
  });

  test("a agenda BR pede e recebe a resposta em português", async ({ page, request }, info) => {
    const email = novoEmail(`br-ia-${info.project.name}`);
    await criarContaPelaApi(request, String(info.project.use.baseURL), email);
    await page.goto("/br/login");
    await page.getByLabel("E-mail", { exact: true }).fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(SENHA);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL("**/br/app");
    await esperarAgendaBr(page, true);

    await page.locator("#addTaskBtn").click();
    await page.locator("#tkTitle").fill("Escrever o e-mail de lançamento");
    await page.locator("#tkMore summary").click();
    await page.locator("#tkAiBtn").click();
    await page.locator("#tkResolveBtn").click();
    await expect(page.locator("#aiResultOverlay")).toHaveClass(/open/);
    await expect(page.locator("#aiResultBody")).toHaveText("Fake answer: Tarefa: Escrever o e-mail de lançamento");
    const ultimo = ia.pedidos[ia.pedidos.length - 1];
    expect(ultimo.sistema).toContain("Responda sempre em português do Brasil");
    await foto(page, info, "br-ia");
  });
});


test.describe("senha pela versão BR", () => {
  test.skip(!portaSmtp, "precisa de E2E_SMTP_PORT e do app mandando e-mail para essa porta");

  let caixa: Awaited<ReturnType<typeof abrirCaixaDeEmail>>;
  test.beforeAll(async () => {
    caixa = await abrirCaixaDeEmail(portaSmtp);
  });
  test.afterAll(async () => {
    await caixa?.fechar();
  });

  test("o e-mail sai em português e o link abre a página BR", async ({ page, request }, info) => {
    const email = novoEmail(`br-senha-${info.project.name}`);
    await criarContaPelaApi(request, String(info.project.use.baseURL), email);
    await page.route("**/api/conta/esqueci", (r) => r.continue({ headers: { ...r.request().headers(), "x-forwarded-for": ipDeTeste() } }));
    await page.goto("/br/login");
    await page.getByRole("link", { name: "Esqueceu a senha?" }).click();
    await expect(page).toHaveURL(/\/br\/esqueci-a-senha$/);
    await page.getByLabel("E-mail", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Enviar o link" }).click();
    await expect(page.getByRole("status")).toBeVisible();

    const m = await caixa.esperar(email);
    expect(m.assunto).toBe("Crie uma senha nova no SmartDayZ");
    expect(m.html).toContain("Feito por Wanessa Ribeiro");
    const achado = /https?:\/\/[^\s"<>]+\/br\/nova-senha\?token=[^\s"<>]+/.exec(m.texto)?.[0];
    expect(achado, "o e-mail precisa ter o link da página BR").toBeTruthy();
    const u = new URL(achado!);

    const nova = "outra-senha-456";
    await page.goto(u.pathname + u.search);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await page.getByLabel("Senha nova", { exact: true }).fill(nova);
    await page.getByLabel("Repita a senha nova").fill(nova);
    await page.getByRole("button", { name: "Salvar senha nova" }).click();
    await expect(page.getByRole("status")).toContainText("Senha trocada");
    await foto(page, info, "br-senha-trocada");
  });
});

test("termos e privacidade da versão BR dizem quem opera o app e o foro", async ({ page }) => {
  await page.goto("/br/termos");
  await expect(page.locator("main")).toContainText("inscrita no CNPJ 62.561.177/0001-14, com sede em Lins, São Paulo");
  await expect(page.locator("main")).toContainText("foro da comarca de Lins (SP)");
  await expect(page.locator("main")).toContainText("cadastra o cartão na página de pagamento do Asaas");
  await expect(page.locator("main")).toContainText("custa R$ 19,90 por mês e começa com 7 dias grátis");
  await expect(page.locator("main")).toContainText("só no cartão de crédito");
  await page.goto("/br/privacidade");
  await expect(page.locator("main")).toContainText("CNPJ 62.561.177/0001-14");
  await expect(page.locator("main")).toContainText("informados pelo Asaas");
});

test("o HTML da versão BR já sai do servidor em pt-BR", async ({ request }) => {
  for (const caminho of ["/br", "/br/termos", "/br/precos", "/br/pagina-que-nao-existe"]) {
    const html = await (await request.get(caminho)).text();
    expect(html, caminho).toMatch(/<html[^>]*\blang="pt-BR"/);
  }
  const ingles = await (await request.get("/terms")).text();
  expect(ingles).toMatch(/<html[^>]*\blang="en"/);
});

test("o cadastro grátis em /br não promete sincronizar entre aparelhos (só o Pro sincroniza)", async ({ page }) => {
  await page.goto("/br/login?modo=cadastro");
  await expect(page.getByText("A conta grátis guarda a sua agenda neste aparelho.")).toBeVisible();
  expect(await page.locator("body").innerText()).not.toMatch(/sincroni/i);
  await page.goto("/br/privacidade");
  await expect(page.locator("main")).toContainText("no Pro, deixar sua agenda sincronizada");
});
