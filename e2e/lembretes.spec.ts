/**
 * Lembrete na hora. O serviço de avisos do navegador é falso (abrirServicoDeAvisos), então o caminho
 * inteiro roda aqui: a agenda manda os horários, o servidor avisa na hora e o service worker mostra.
 * Só roda com E2E_AVISOS_PORT e o app com LEMBRETE_HOST_DE_TESTE nessa porta (scripts/e2e-local.sh).
 */
import postgres from "postgres";
import type { Page, TestInfo } from "@playwright/test";
import { abrirServicoDeAvisos, criarContaNaPagina, expect, foto, ipDeTeste, novoEmail, outroAparelho, semEstouro, test } from "./apoio";

const porta = Number(process.env.E2E_AVISOS_PORT || 0);
test.skip(!porta, "precisa de E2E_AVISOS_PORT e do app com LEMBRETE_HOST_DE_TESTE nessa porta");

/** O fuso em que agora são 10 e pouco da manhã: "daqui a 3 horas" cai sempre no mesmo dia. */
const avanco = ((10 - new Date().getUTCHours() + 36) % 24) - 12;
const FUSO = `Etc/GMT${avanco > 0 ? "-" : "+"}${Math.abs(avanco)}`;
test.use({ timezoneId: FUSO });

type Servico = Awaited<ReturnType<typeof abrirServicoDeAvisos>>;
type Aparelho = ReturnType<Servico["aparelho"]>;
let servico: Servico;
test.beforeAll(async () => {
  servico = await abrirServicoDeAvisos(porta);
});
test.afterAll(async () => {
  await servico?.fechar();
});

/**
 * O Chromium do teste não fala com o serviço de avisos do Google nem mostra o pedido de permissão:
 * a assinatura e a resposta da pessoa são as do aparelho falso. O resto da página é o de verdade.
 */
async function comAvisos(page: Page, aparelho: Aparelho, resposta: "granted" | "denied" = "granted") {
  await page.addInitScript(
    ({ assinatura, resposta }) => {
      const LIGADA = "teste:assinado", PERMISSAO = "teste:permissao";
      const sub = {
        endpoint: assinatura.endpoint,
        toJSON: () => assinatura,
        unsubscribe: async () => (localStorage.removeItem(LIGADA), true),
      };
      Object.defineProperty(Notification, "permission", { get: () => localStorage.getItem(PERMISSAO) || "default" });
      Notification.requestPermission = async () => (localStorage.setItem(PERMISSAO, resposta), resposta);
      PushManager.prototype.getSubscription = async () => (localStorage.getItem(LIGADA) ? sub : null) as unknown as PushSubscription;
      PushManager.prototype.subscribe = async () => (localStorage.setItem(LIGADA, "1"), sub) as unknown as PushSubscription;
    },
    { assinatura: aparelho.assinatura, resposta },
  );
}

/** Põe na agenda deste aparelho um compromisso para daqui a `minutos`, na hora local do navegador. */
async function agendaCom(page: Page, itens: { id: string; titulo: string; minutos: number }[]) {
  await page.addInitScript((itens) => {
    if (localStorage.getItem("agenda.v3")) return;
    const dois = (n: number) => String(n).padStart(2, "0");
    const events = itens.map((i) => {
      const d = new Date(Date.now() + i.minutos * 60_000);
      return {
        id: i.id, title: i.titulo, note: "", done: false, quad: null,
        date: `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`,
        time: `${dois(d.getHours())}:${dois(d.getMinutes())}`,
      };
    });
    localStorage.setItem("agenda.v3", JSON.stringify({
      contexts: [{ id: "p1", name: "Pessoal" }], active: "p1", daysOff: [], updatedAt: Date.now(),
      day: { inicio: 0, fim: 24 }, data: { p1: { events, tasks: [] } },
    }));
  }, itens);
}

/** O corpo do último envio da lista ao servidor. */
function olharEnvios(page: Page) {
  const envios: { assinatura: unknown; itens: { id: string; em: number; titulo?: string }[] }[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/lembretes") envios.push(r.postDataJSON());
  });
  return envios;
}

const VERSOES = [
  { caminho: "/app", ligar: "Turn on reminders", titulo: "Reminders", estado: "On for this device.", texto: /^At \d\d:\d\d$/, lingua: "en" },
  { caminho: "/br/app", ligar: "Ligar lembrete", titulo: "Lembretes", estado: "Ligado neste aparelho.", texto: /^Às \d\d:\d\d$/, lingua: "pt" },
];

for (const v of VERSOES) {
  test(`${v.caminho}: o convite liga, o aviso chega na hora e o título não sai do aparelho`, async ({ page }, info) => {
    test.setTimeout(200_000);
    const aparelho = servico.aparelho();
    await comAvisos(page, aparelho);
    await agendaCom(page, [
      { id: "consulta", titulo: "Consulta do João", minutos: 2 },
      { id: "depois", titulo: "Mercado", minutos: 60 * 26 },
    ]);
    const envios = olharEnvios(page);
    await page.goto(v.caminho);

    await test.step("quem já marcou alguma coisa com hora vê o convite", async () => {
      await expect(page.locator("#lembConvite")).toBeVisible();
      await semEstouro(page);
      await page.locator("#lembConvite").scrollIntoViewIfNeeded();
      // foto de página inteira tira do Chromium o "toque", e a janela passaria a falar como no computador
      await foto(page, info, `lembrete-${v.lingua}-1-convite`);
      await page.getByRole("button", { name: v.ligar, exact: true }).click();
      await expect(page.locator("#lembConvite")).toBeHidden();
      await expect(page.locator("#lembBtn")).toHaveClass(/on/);
    });

    await test.step("só o código e a hora vão para o servidor", async () => {
      const ultimo = envios[envios.length - 1];
      expect(ultimo.itens.map((i) => Object.keys(i))).toEqual([["id", "em"], ["id", "em"]]);
      expect(JSON.stringify(ultimo)).not.toContain("Consulta");
    });

    await test.step("a janela diz que está ligado e qual é o próximo", async () => {
      await page.locator("#lembBtn").click();
      await expect(page.getByRole("heading", { name: v.titulo, exact: true })).toBeVisible();
      await expect(page.locator("#lembEstado")).toContainText(v.estado);
      await expect(page.locator("#lembEstado")).toContainText("Consulta do João");
      const toque = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
      await expect(page.locator("#lembNota")).toContainText(v.lingua === "pt" ? (toque ? "fica neste aparelho." : "No computador") : toque ? "stays on this device." : "On a computer");
      if (toque) expect((await page.locator("#lembTestar").boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await semEstouro(page);
      await foto(page, info, `lembrete-${v.lingua}-2-ligado`);
    });

    await test.step("o botão de testar manda um aviso", async () => {
      await page.locator("#lembTestar").click();
      await expect.poll(() => aparelho.avisos.map((a) => a.dados.i)).toEqual(["teste"]);
      await expect(page.locator("#lembMsg")).toHaveClass(/ok/);
      await foto(page, info, `lembrete-${v.lingua}-3-teste`);
      await page.locator("#lembClose").click();
    });

    const naHora = envios[envios.length - 1].itens.find((i) => i.id === "consulta")!.em;
    await test.step("o aviso sai na hora, uma vez só", async () => {
      await expect.poll(() => aparelho.avisos.length, { timeout: 150_000, intervals: [1000] }).toBe(2);
      const a = aparelho.avisos[1];
      expect(a.dados).toEqual({ i: "consulta", e: naHora, l: v.lingua });
      expect(a.comChave).toBe(true);
      expect(a.em - naHora).toBeGreaterThanOrEqual(0);
      expect(a.em - naHora).toBeLessThan(15_000);
    });

    await test.step("o service worker acha o título no aparelho", async () => {
      const texto = await textoDoAviso(page, aparelho.avisos[1].dados);
      expect(texto.titulo).toBe("Consulta do João");
      expect(texto.corpo).toMatch(v.texto);
      expect(texto.app).toBe(v.caminho);
      const teste = await textoDoAviso(page, aparelho.avisos[0].dados);
      expect(teste.titulo).toBe(v.lingua === "pt" ? "O lembrete está funcionando" : "Reminders are working");
    });
  });
}

/** Passa o aviso pelo service worker de verdade, trocando só a janela do sistema por uma lista. */
async function textoDoAviso(page: Page, dados: unknown): Promise<{ titulo: string; corpo: string; app: string; dia: string }> {
  await page.evaluate(() => navigator.serviceWorker.ready);
  const sw = page.context().serviceWorkers()[0] ?? (await page.context().waitForEvent("serviceworker"));
  return sw.evaluate(async (dados) => {
    type Mostrar = (titulo: string, o?: { body?: string; data: { app: string; dia: string } }) => Promise<void>;
    const eu = self as unknown as { registration: { showNotification: Mostrar }; dispatchEvent(e: Event): void };
    const Evento = (self as unknown as { PushEvent: new (tipo: string, o: { data: string }) => Event & { waitUntil(p: Promise<unknown>): void } }).PushEvent;
    let visto: unknown = null;
    const original = eu.registration.showNotification;
    eu.registration.showNotification = async (titulo, o) => {
      visto = { titulo, corpo: o?.body, app: o?.data.app, dia: o?.data.dia };
    };
    const espera: Promise<unknown>[] = [];
    const evento = new Evento("push", { data: JSON.stringify(dados) });
    evento.waitUntil = (p: Promise<unknown>) => void espera.push(p);
    eu.dispatchEvent(evento);
    await Promise.all(espera);
    eu.registration.showNotification = original;
    return visto as never;
  }, dados);
}

test("feito não avisa, a antecedência adianta, recarregar continua ligado e desligar apaga tudo", async ({ page }) => {
  const aparelho = servico.aparelho();
  await comAvisos(page, aparelho);
  await agendaCom(page, [
    { id: "a", titulo: "Reunião", minutos: 90 },
    { id: "b", titulo: "Dentista", minutos: 180 },
  ]);
  const envios = olharEnvios(page);
  const ultimo = () => envios[envios.length - 1]?.itens ?? [];
  await page.goto("/br/app");
  await page.locator("#lembSim").click();
  await expect.poll(() => ultimo().map((i) => i.id)).toEqual(["a", "b"]);
  const antes = ultimo()[1].em;

  await page.locator("#lembBtn").click();
  await page.locator("#lembAntes").selectOption("30");
  await expect.poll(() => ultimo()[1].em).toBe(antes - 30 * 60_000);
  await page.locator("#lembClose").click();

  await page.locator("#dayList .ev-check").first().click();
  await expect.poll(() => ultimo().map((i) => i.id)).toEqual(["b"]);

  await page.reload();
  await expect(page.locator("#lembBtn")).toHaveClass(/on/);
  await expect(page.locator("#lembConvite")).toBeHidden();
  await page.locator("#lembBtn").click();
  await expect(page.locator("#lembAntes")).toHaveValue("30");

  await page.locator("#lembLigar").click();
  await expect(page.locator("#lembEstado")).toHaveText("Desligado neste aparelho.");
  await page.locator("#lembClose").click();
  await expect(page.locator("#lembConvite"), "quem desligou não é convidado de novo").toBeHidden();
  const teste = await page.request.post("/api/lembretes/teste", { data: { endpoint: aparelho.assinatura.endpoint } });
  expect(teste.status(), "o servidor esqueceu o aparelho").toBe(502);
  expect(aparelho.avisos).toHaveLength(0);
});

test("permissão negada, navegador sem aviso e iPhone fora do app explicam o que fazer", async ({ page, browser }, info) => {
  await comAvisos(page, servico.aparelho(), "denied");
  await agendaCom(page, [{ id: "a", titulo: "Reunião", minutos: 90 }]);
  await page.goto("/br/app");
  await page.locator("#lembSim").click();
  await expect(page.locator("#lembAjuda")).toContainText("As notificações estão bloqueadas para o SmartDayZ.");
  await expect(page.locator("#lembLigar")).toBeHidden();
  await foto(page, info, "lembrete-bloqueado");
  await page.keyboard.press("Escape");
  await expect(page.locator("#lembOverlay")).not.toHaveClass(/open/);

  const iphone = await browser.newContext({
    baseURL: String(info.project.use.baseURL), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  });
  const p = await iphone.newPage();
  await p.addInitScript(() => {
    // no Safari do iPhone, o aviso só existe dentro do app da tela inicial
    delete (window as { PushManager?: unknown }).PushManager;
    delete (window as { Notification?: unknown }).Notification;
  });
  await agendaCom(p, [{ id: "a", titulo: "Reunião", minutos: 90 }]);
  await p.goto("/br/app");
  await p.locator("#lembSim").click();
  await expect(p.locator("#lembAjuda")).toContainText("No iPhone, o lembrete só funciona no app instalado.");
  await semEstouro(p);
  await foto(p, info, "lembrete-iphone");
  await iphone.close();
});

test("agora não: o convite some e não volta", async ({ page }) => {
  await comAvisos(page, servico.aparelho());
  await agendaCom(page, [{ id: "a", titulo: "Meeting", minutos: 90 }]);
  await page.goto("/app");
  await page.locator("#lembNao").click();
  await expect(page.locator("#lembConvite")).toBeHidden();
  await page.reload();
  await expect(page.locator("#todayStr")).not.toBeEmpty();
  await expect(page.locator("#lembConvite")).toBeHidden();
  await expect(page.locator("#lembBtn")).toBeVisible();
});

test("tocar no aviso abre a agenda no dia do item", async ({ page }) => {
  await agendaCom(page, [{ id: "a", titulo: "Meeting", minutos: 60 * 24 }]);
  await page.goto("/app");
  const dia = await page.evaluate(() => JSON.parse(localStorage.getItem("agenda.v3")!).data.p1.events[0].date);
  await expect(page.locator("#dayList")).not.toContainText("Meeting");
  await page.goto(`/app?dia=${dia}`);
  await expect(page.locator("#dayList")).toContainText("Meeting");
  expect(new URL(page.url()).search).toBe("");
});

/** Pela API, como se fosse o aparelho: aqui o que importa é a hora, e a tela só marca minuto cheio. */
async function mandarLista(page: Page, aparelho: Aparelho | null, itens: unknown[], ip = ipDeTeste()) {
  return page.request.post("/api/lembretes", {
    headers: { "x-forwarded-for": ip },
    data: { lingua: "pt", assinatura: aparelho?.assinatura ?? null, itens },
  });
}

test("servidor: falha passageira tenta de novo, aparelho que saiu é esquecido e item tirado não avisa", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "precisa do banco para envelhecer um aparelho");
  const instavel = servico.aparelho([503]), saiu = servico.aparelho([410]), mudou = servico.aparelho();
  const em = Date.now() + 4000;
  for (const a of [instavel, saiu, mudou]) expect((await mandarLista(page, a, [{ id: "x", em, titulo: "Segredo" }])).status()).toBe(200);
  expect((await mandarLista(page, mudou, [])).status()).toBe(200);
  const banco = postgres(process.env.DATABASE_URL!, { max: 1 });
  const velhos = await banco`UPDATE lembrete_aparelho SET visto_em = now() - interval '1 hour' WHERE endpoint = ${saiu.assinatura.endpoint} RETURNING id`;
  await banco.end();
  expect(velhos).toHaveLength(1);
  await expect.poll(() => instavel.avisos.length, { timeout: 30_000 }).toBe(1);
  expect(instavel.avisos[0].dados, "sem conta, o título é jogado fora mesmo que venha").toEqual({ i: "x", e: em, l: "pt" });
  const teste = await page.request.post("/api/lembretes/teste", { data: { endpoint: saiu.assinatura.endpoint } });
  expect(teste.status()).toBe(502);
  expect(saiu.respostas).toHaveLength(0);
  expect(mudou.avisos).toHaveLength(0);
});

test("servidor: aparelho que acabou de ligar não é esquecido quando o Google ainda não o conhece", async ({ page }) => {
  const novo = servico.aparelho([410, 410]);
  expect((await mandarLista(page, novo, [{ id: "x", em: Date.now() + 60 * 60_000 }])).status()).toBe(200);
  for (const vez of [1, 2]) {
    const teste = await page.request.post("/api/lembretes/teste", { data: { endpoint: novo.assinatura.endpoint } });
    expect(teste.status()).toBe(200);
    expect(novo.avisos.map((a) => a.dados.i)).toEqual(Array(vez).fill("teste"));
  }
});

test("servidor: recusa endereço que não é de aviso, lista sem dono e corpo grande", async ({ page }) => {
  const bom = servico.aparelho();
  for (const endpoint of ["http://127.0.0.1:5432/x", "http://169.254.169.254/latest", "https://exemplo.com/x"]) {
    const r = await page.request.post("/api/lembretes", { data: { assinatura: { ...bom.assinatura, endpoint }, itens: [] } });
    expect(r.status(), endpoint).toBe(400);
  }
  expect((await mandarLista(page, null, [])).status()).toBe(401);
  expect((await mandarLista(page, bom, [{ id: "x".repeat(200_000), em: 1 }])).status()).toBe(413);
  expect((await page.request.post("/api/lembretes", { data: "{" })).status()).toBe(400);
});

async function pro(page: Page, info: TestInfo, rotulo: string) {
  await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail(`lembrete-${rotulo}-${info.project.name}`));
  const eu = await (await page.request.get("/api/factory/me")).json();
  test.skip(!eu.access.allowed, "precisa do app com TRIAL_DAYS maior que zero");
}

test("Pro: o que é marcado no computador avisa no celular, com o título, e sair da conta para de avisar", async ({ page, browser }, info) => {
  await pro(page, info, "pro");
  const celular = await outroAparelho(browser, info, FUSO);
  await celular.addCookies(await page.context().cookies());
  const c = await celular.newPage();
  const aparelho = servico.aparelho();
  await comAvisos(c, aparelho);
  await agendaCom(c, [{ id: "a", titulo: "Dentista", minutos: 180 }]);
  await c.goto("/br/app");
  await expect(c.locator("#syncChip")).toHaveText("sincronizado");
  await c.locator("#lembSim").click();
  await expect(c.locator("#lembBtn")).toHaveClass(/on/);

  await test.step("o computador, sem lembrete ligado, manda a lista da conta", async () => {
    const envios = olharEnvios(page);
    await page.goto("/br/app");
    await expect.poll(() => envios[envios.length - 1]?.itens.map((i) => i.titulo)).toEqual(["Dentista"]);
    expect(envios[envios.length - 1].assinatura).toBeNull();
  });

  await test.step("o aviso chega ao celular com o título", async () => {
    const em = Date.now() + 3000;
    const r = await mandarLista(page, null, [{ id: "novo", em, titulo: "Ligar para a Ana", corpo: "Às 15:00" }]);
    expect(await r.json()).toEqual({ ok: true, guardados: 1, aparelhos: 1 });
    await expect.poll(() => aparelho.avisos.length, { timeout: 30_000 }).toBe(1);
    expect(aparelho.avisos[0].dados).toEqual({ i: "novo", e: em, l: "pt", t: "Ligar para a Ana", c: "Às 15:00" });
    const texto = await textoDoAviso(c, aparelho.avisos[0].dados);
    expect(texto.titulo).toBe("Ligar para a Ana");
  });

  await test.step("a conta apagada leva o aparelho e a lista junto", async () => {
    const r = await page.request.post("/api/conta/apagar", {
      headers: { origin: String(info.project.use.baseURL) },
      data: { confirmacao: "APAGAR", lingua: "pt" },
    });
    expect(r.ok(), `apagar respondeu ${r.status()}`).toBeTruthy();
    const teste = await page.request.post("/api/lembretes/teste", { data: { endpoint: aparelho.assinatura.endpoint } });
    expect(teste.status()).toBe(502);
  });
  await celular.close();
});
