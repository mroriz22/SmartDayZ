/**
 * Aviso de feriados da cidade, só na agenda BR (/br/app): escolher a cidade, o aviso uma semana
 * antes, marcar folga ou dizer que vai trabalhar, trocar de cidade e desligar. Quem já usa a
 * agenda não perde nada, e a agenda em inglês continua sem o aviso.
 */
import type { Page } from "@playwright/test";
import { criarContaNaPagina, expect, foto, novoEmail, outroAparelho, semEstouro, test } from "./apoio";

test.use({ locale: "pt-BR", timezoneId: "America/Sao_Paulo" });

/** Quarta, 3 de fevereiro de 2027: faltam 6 dias para a terça de Carnaval. */
const QUARTA = "2027-02-03T09:00:00-03:00";
const CARNAVAL = "2027-02-09";

type Item = Record<string, unknown> & { id: string; title: string };
type Agenda = {
  contexts: Array<{ id: string; name: string }>;
  active: string;
  data: Record<string, { events: Item[]; tasks: Item[]; series?: unknown[] }>;
  daysOff: string[];
  updatedAt: number;
  feriados?: { cidade: { nome: string; uf: string } | null; avisar: boolean; facultativo: boolean; convite: string; resp: Record<string, string> };
};

const compromisso = (id: string, title: string, date: string, time: string): Item => ({ id, title, date, time, note: "", quad: null, imp: false, urg: false, done: false });
const tarefa = (id: string, title: string, dia: string, resto: Record<string, unknown> = {}): Item => ({
  id, title, start: dia, due: dia, time: "09:00", note: "", quad: null, imp: false, urg: false, done: false, ...resto,
});

/** Uma agenda como a de quem já usa o app: duas agendas, itens em vários dias e uma folga antiga. */
function agendaDeQuemJaUsa(): Agenda {
  return {
    contexts: [{ id: "c1", name: "Pessoal" }, { id: "c2", name: "Trabalho" }],
    active: "c2",
    data: {
      c1: { events: [compromisso("e9", "Dentista", "2027-02-04", "08:00")], tasks: [tarefa("t9", "Pagar a luz", "2027-02-05")], series: [] },
      c2: {
        events: [compromisso("e1", "Reunião com a Marta", CARNAVAL, "10:00"), compromisso("e2", "Almoço com o time", "2027-02-11", "12:00")],
        tasks: [tarefa("t1", "Enviar o orçamento", CARNAVAL), tarefa("t2", "Fechar o relatório", "2027-02-12"), tarefa("t3", "Já feita", CARNAVAL, { done: true })],
        series: [],
      },
    },
    daysOff: ["2027-01-15"],
    updatedAt: Date.parse("2027-02-01T12:00:00Z"),
  };
}

async function abrir(page: Page, agenda?: Agenda, quando = QUARTA) {
  await page.clock.setFixedTime(new Date(quando));
  if (agenda) {
    await page.addInitScript((a) => {
      if (!localStorage.getItem("agenda.v3")) localStorage.setItem("agenda.v3", a);
    }, JSON.stringify(agenda));
  }
  await page.goto("/br/app");
  await expect(page.locator("#todayStr")).not.toBeEmpty();
}
const guardada = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("agenda.v3") || "{}")) as Promise<Agenda>;
const cartao = (page: Page) => page.locator("#ferCartao");

async function escolherCidade(page: Page, texto: string, opcao: RegExp, campo = "#ferCidade") {
  await page.locator(campo).fill(texto);
  await page.getByRole("option", { name: opcao }).first().click();
}
async function abrirPerfil(page: Page) {
  await page.locator("#profileBtn").click();
  await expect(page.locator("#profileOverlay")).toHaveClass(/open/);
}
/** Vai para um dia pelo calendário do mês. */
async function irPara(page: Page, dia: number) {
  await page.locator("#days .day:not(.muted)").nth(dia - 1).click();
}

function semErros(page: Page) {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  return () => expect(erros, "erro de JavaScript na página").toEqual([]);
}

test("escolhe a cidade, recebe o aviso, marca a folga e passa a tarefa para outro dia", async ({ page }, info) => {
  const conferirErros = semErros(page);
  await abrir(page, agendaDeQuemJaUsa());

  await expect(cartao(page)).toContainText("Quer saber antes dos feriados da sua cidade?");
  await expect(cartao(page)).toContainText("O app não pede a localização do seu celular");
  await page.locator("#ferCidade").fill("lin");
  await expect(page.getByRole("option", { name: "Lins SP" })).toBeVisible();
  await semEstouro(page);
  await foto(page, info, "feriados-1-cidade");
  await page.getByRole("option", { name: "Lins SP" }).click();

  await expect(cartao(page)).toContainText("Faltam 6 dias");
  await expect(cartao(page).getByRole("heading")).toHaveText("Carnaval");
  await expect(cartao(page)).toContainText("Terça-feira, 9 de fevereiro");
  await expect(cartao(page)).toContainText("Ainda não conferido em Lins");
  await expect(cartao(page)).toContainText("Em 2026 foi feriado em Lins. Falta conferir o calendário de 2027 da prefeitura.");
  await expect(cartao(page)).toContainText("Você tem 1 compromisso e 1 tarefa nesse dia.");
  await semEstouro(page);
  await foto(page, info, "feriados-2-aviso");

  await page.getByLabel("Folgar também na segunda, dia 8").check();
  await page.getByRole("button", { name: "Marcar folga" }).click();
  await expect(cartao(page)).toContainText("Folga marcada");
  await expect(cartao(page)).toContainText("Ficaram 2 coisas nesses dias. O que passa para quarta, dia 10?");
  await expect(page.getByLabel(/Enviar o orçamento/)).toBeChecked();
  await expect(page.getByLabel(/Reunião com a Marta/)).not.toBeChecked();
  await expect(cartao(page)).toContainText("Combine com a pessoa antes de mudar.");
  await semEstouro(page);
  await foto(page, info, "feriados-3-folga");

  await page.getByRole("button", { name: "Passar 1 para quarta" }).click();
  await expect(cartao(page)).toBeHidden();
  const s = await guardada(page);
  expect(s.daysOff.sort()).toEqual(["2027-01-15", "2027-02-08", CARNAVAL]);
  const t1 = s.data.c2.tasks.find((t) => t.id === "t1");
  expect([t1?.start, t1?.due]).toEqual(["2027-02-10", "2027-02-10"]);
  expect(s.data.c2.events.find((e) => e.id === "e1")?.date).toBe(CARNAVAL);
  expect(s.feriados?.cidade).toEqual({ nome: "Lins", uf: "SP" });
  expect(s.feriados?.resp).toEqual({ [CARNAVAL]: "folga" });

  // recarregou: continua marcado e não pergunta de novo
  await page.reload();
  await expect(page.locator("#todayStr")).not.toBeEmpty();
  await page.waitForTimeout(800);
  await expect(cartao(page)).toBeHidden();
  conferirErros();
});

test("vou trabalhar: o dia segue normal, dá para desfazer e o nome do feriado fica no dia", async ({ page }, info) => {
  const antes = agendaDeQuemJaUsa();
  await abrir(page, antes);
  await escolherCidade(page, "sao paulo", /^São Paulo SP$/);
  await expect(cartao(page)).toContainText("Ponto facultativo em São Paulo");
  await expect(cartao(page)).toContainText("Não é feriado");
  await page.getByRole("button", { name: "Vou trabalhar" }).click();
  await expect(cartao(page)).toBeHidden();
  await expect(page.locator("#toast")).toContainText("Combinado: terça, dia 9, é dia normal.");
  await page.locator("#toast").getByRole("button", { name: "Desfazer" }).click();
  await expect(cartao(page)).toContainText("Faltam 6 dias");
  await page.getByRole("button", { name: "Vou trabalhar" }).click();
  const s = await guardada(page);
  expect(s.daysOff).toEqual(antes.daysOff);
  expect(s.data.c2.tasks).toEqual(antes.data.c2.tasks);
  expect(s.data.c2.events).toEqual(antes.data.c2.events);

  await irPara(page, 9);
  await expect(page.locator("#ferDoDia")).toHaveText("Carnaval, ponto facultativo em São Paulo");
  await semEstouro(page);
  await foto(page, info, "feriados-4-dia");
  await irPara(page, 10);
  await expect(page.locator("#ferDoDia")).toBeHidden();
});

test("dia sem tarefa: a folga é marcada num toque só e dá para desfazer", async ({ page }) => {
  await abrir(page);
  await escolherCidade(page, "rio de janeiro", /^Rio de Janeiro RJ$/);
  await expect(cartao(page)).toContainText("Feriado no estado do Rio");
  await expect(cartao(page)).not.toContainText("Você tem");
  await page.getByRole("button", { name: "Marcar folga" }).click();
  await expect(cartao(page)).toBeHidden();
  await expect(page.locator("#toast")).toContainText("Folga marcada: terça, dia 9.");
  expect((await guardada(page)).daysOff).toEqual([CARNAVAL]);
  await page.locator("#toast").getByRole("button", { name: "Desfazer" }).click();
  await expect(cartao(page)).toContainText("Faltam 6 dias");
  expect((await guardada(page)).daysOff).toEqual([]);
});

test("troca de cidade no perfil: os feriados mudam e a folga marcada fica", async ({ page }, info) => {
  await abrir(page, agendaDeQuemJaUsa());
  await escolherCidade(page, "Lins", /^Lins SP$/);
  await page.getByRole("button", { name: "Vou trabalhar" }).click();
  await abrirPerfil(page);
  await expect(page.locator("#ferPerfil")).toContainText("Lins, SP");
  await page.locator("#ferPerfil").scrollIntoViewIfNeeded();
  await semEstouro(page);
  await foto(page, info, "feriados-5-perfil");

  // cidade nova, pergunta nova: "vou trabalhar" valia para Lins
  await page.locator("#ferTrocar").click();
  await escolherCidade(page, "manaus", /^Manaus AM$/, "#ferPfCidade");
  await expect(page.locator("#ferPerfil")).toContainText("Manaus, AM");
  await page.keyboard.press("Escape");
  await page.locator("#profileOverlay").evaluate((el) => el.classList.remove("open"));
  await expect(cartao(page)).toContainText("Feriado em Manaus");
  await page.getByRole("button", { name: "Marcar folga" }).click();
  await page.getByRole("button", { name: /Deixar tudo na terça/ }).click();
  expect((await guardada(page)).daysOff).toContain(CARNAVAL);

  // cidade que ainda não foi conferida: diz isso, e a folga continua lá
  await abrirPerfil(page);
  await page.locator("#ferTrocar").click();
  await escolherCidade(page, "adamantina", /^Adamantina SP$/, "#ferPfCidade");
  await expect(page.locator("#ferPerfil")).toContainText("Os da cidade ainda não foram conferidos");
  const s = await guardada(page);
  expect(s.daysOff).toContain(CARNAVAL);
  expect(s.feriados?.cidade).toEqual({ nome: "Adamantina", uf: "SP" });

  // tirar a cidade apaga o nome dela e não mexe na agenda
  await page.locator("#ferTrocar").click();
  await page.locator("#ferTirar").click();
  const fim = await guardada(page);
  expect(fim.feriados?.cidade).toBeNull();
  expect(JSON.stringify(fim)).not.toContain("Adamantina");
  expect(fim.data).toEqual(s.data);
  expect(fim.daysOff).toEqual(s.daysOff);
});

test("desligar o aviso e só feriado", async ({ page }) => {
  await abrir(page, agendaDeQuemJaUsa());
  await escolherCidade(page, "Sao Paulo", /^São Paulo SP$/);
  await expect(cartao(page)).toContainText("Ponto facultativo em São Paulo");
  await abrirPerfil(page);
  await page.getByRole("radio", { name: "Só feriado" }).click();
  await expect(cartao(page)).toBeHidden();
  await page.locator("#ferFacult").getByRole("radio", { name: "Sim" }).click();
  await expect(cartao(page)).toContainText("Faltam 6 dias");
  await page.getByRole("radio", { name: "Não avisar" }).click();
  await expect(cartao(page)).toBeHidden();
  await page.reload();
  await expect(page.locator("#todayStr")).not.toBeEmpty();
  await page.waitForTimeout(800);
  await expect(cartao(page)).toBeHidden();
  await abrirPerfil(page);
  await page.locator("#ferAvisar").getByRole("radio", { name: "Sim" }).click();
  await expect(cartao(page)).toContainText("Faltam 6 dias");
});

test("agora não: o convite some de vez e a cidade continua no perfil", async ({ page }) => {
  await abrir(page, agendaDeQuemJaUsa());
  await cartao(page).getByRole("button", { name: "Agora não" }).click();
  await expect(cartao(page)).toBeHidden();
  await page.reload();
  await expect(page.locator("#todayStr")).not.toBeEmpty();
  await page.waitForTimeout(800);
  await expect(cartao(page)).toBeHidden();
  await abrirPerfil(page);
  await escolherCidade(page, "Lins", /^Lins SP$/, "#ferPfCidade");
  await expect(cartao(page)).toContainText("Faltam 6 dias");
});

test("busca: teclado, cidade que não existe e o mesmo nome em outro estado", async ({ page }) => {
  await abrir(page);
  await page.locator("#ferCidade").fill("xyzabc");
  await expect(cartao(page)).toContainText("Não achei essa cidade");
  await page.locator("#ferCidade").fill("santa luzia pb");
  await expect(page.getByRole("option").first()).toHaveText("Santa Luzia PB");
  await page.locator("#ferCidade").press("Enter");
  expect((await guardada(page)).feriados?.cidade).toEqual({ nome: "Santa Luzia", uf: "PB" });
});

test("fora da semana do feriado não aparece nada, e no dia ainda aparece", async ({ page }) => {
  const agenda = agendaDeQuemJaUsa();
  agenda.feriados = { cidade: { nome: "Lins", uf: "SP" }, avisar: true, facultativo: true, convite: "", resp: {} };
  await abrir(page, agenda, "2027-02-01T09:00:00-03:00");
  await page.waitForTimeout(800);
  await expect(cartao(page)).toBeHidden();
  await page.clock.setFixedTime(new Date("2027-02-08T09:00:00-03:00"));
  await page.reload();
  await expect(cartao(page)).toContainText("É amanhã");
  await page.clock.setFixedTime(new Date("2027-02-09T09:00:00-03:00"));
  await page.reload();
  await expect(cartao(page)).toContainText("É hoje");
  await expect(page.getByLabel(/Folgar também/)).toHaveCount(0);
});

test("quem já usa a agenda não perde nada ao abrir, escolher a cidade e recusar", async ({ page }) => {
  const antes = agendaDeQuemJaUsa();
  await abrir(page, antes);
  await escolherCidade(page, "Lins", /^Lins SP$/);
  await page.getByRole("button", { name: "Vou trabalhar" }).click();
  const depois = await guardada(page);
  expect(depois.contexts).toEqual(antes.contexts);
  expect(depois.active).toBe(antes.active);
  expect(depois.daysOff).toEqual(antes.daysOff);
  for (const c of ["c1", "c2"]) {
    for (const lista of ["events", "tasks"] as const) {
      expect(depois.data[c][lista], `${c}.${lista}`).toEqual(antes.data[c][lista]);
    }
  }
});

test("se o aviso quebrar, a agenda abre como sempre", async ({ page }) => {
  await page.route("**/br/app", async (r) => {
    const resposta = await r.fetch();
    const html = (await resposta.text()).replace("window.SmartFeriados.base = ", "window.SmartFeriados = null; var quebrado = ");
    await r.fulfill({ response: resposta, body: html.replace("window.SmartFeriados.criar(", "(") });
  });
  const antes = agendaDeQuemJaUsa();
  await abrir(page, antes);
  await expect(page.locator("#days .day.today")).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.locator("#ferCartao:visible")).toHaveCount(0);
  await irPara(page, 9);
  await expect(page.locator("#dayPanel")).toContainText("Reunião com a Marta");
  await abrirPerfil(page);
  expect((await guardada(page)).data.c2.tasks).toEqual(antes.data.c2.tasks);
});

test("a agenda em inglês continua sem o aviso e guarda a cidade escolhida na outra", async ({ page }, info) => {
  const agenda = agendaDeQuemJaUsa();
  agenda.feriados = { cidade: { nome: "Lins", uf: "SP" }, avisar: true, facultativo: true, convite: "", resp: {} };
  await page.clock.setFixedTime(new Date(QUARTA));
  await page.addInitScript((a) => {
    if (!localStorage.getItem("agenda.v3")) localStorage.setItem("agenda.v3", a);
  }, JSON.stringify(agenda));
  await page.goto("/app");
  await expect(page.locator("#todayStr")).toContainText("Wednesday");
  await page.waitForTimeout(800);
  await expect(page.locator("#ferCartao, #ferDoDia, #ferPerfil, #feriados")).toHaveCount(0);
  expect(await page.content()).not.toMatch(/feriado|SmartFeriados/i);
  await irPara(page, 9);
  await page.locator("#dayOffBtn").click();
  const s = await guardada(page);
  expect(s.daysOff).toContain(CARNAVAL);
  expect(s.feriados?.cidade).toEqual({ nome: "Lins", uf: "SP" });
  await foto(page, info, "feriados-ingles");
});

test("conta com nuvem: a cidade e a folga chegam no outro aparelho", async ({ page, browser }, info) => {
  const base = String(info.project.use.baseURL);
  await criarContaNaPagina(page, base, novoEmail(`feriados-${info.project.name}`));
  // o relógio do navegador fica no dia real aqui: a sessão da conta vale a partir de hoje
  await page.goto("/br/app");
  await expect(page.locator("#loginBtn")).toBeHidden();
  await escolherCidade(page, "Lins", /^Lins SP$/);
  await expect(page.locator("#syncChip")).toHaveText("sincronizado");
  await page.waitForTimeout(2500); // a gravação na nuvem sai 1,5 s depois
  await expect(page.locator("#syncChip")).toHaveText("sincronizado");

  const outro = await outroAparelho(browser, info);
  await outro.addCookies(await page.context().cookies());
  const p2 = await outro.newPage();
  await p2.goto("/br/app");
  await expect(p2.locator("#loginBtn")).toBeHidden();
  await expect.poll(async () => (await guardada(p2)).feriados?.cidade).toEqual({ nome: "Lins", uf: "SP" });
  await expect(p2.locator("#ferCidade")).toHaveCount(0);
  await outro.close();
});

test("nuvem gravada antes de existir o aviso: a cidade escolhida aqui continua e nada da nuvem some", async ({ page }, info) => {
  const base = String(info.project.use.baseURL);
  await criarContaNaPagina(page, base, novoEmail(`feriados-antiga-${info.project.name}`));
  const nuvem = agendaDeQuemJaUsa();
  nuvem.updatedAt = Date.now() + 60_000;
  const r = await page.request.post("/api/product/snapshot", { data: { data: nuvem, device: "Web" } });
  expect(r.status()).toBe(200);
  const daqui: Agenda = {
    contexts: [{ id: "p1", name: "Pessoal" }], active: "p1", data: { p1: { events: [], tasks: [] } }, daysOff: [], updatedAt: 1,
    feriados: { cidade: { nome: "Lins", uf: "SP" }, avisar: true, facultativo: true, convite: "", resp: {} },
  };
  await page.addInitScript((a) => {
    if (!localStorage.getItem("agenda.v3")) localStorage.setItem("agenda.v3", a);
  }, JSON.stringify(daqui));
  await page.goto("/br/app");
  await expect(page.locator("#loginBtn")).toBeHidden();
  await expect.poll(async () => (await guardada(page)).contexts.length).toBe(2);
  const s = await guardada(page);
  expect(s.feriados?.cidade).toEqual({ nome: "Lins", uf: "SP" });
  expect(s.data.c2.tasks.map((t) => t.id)).toEqual(["t1", "t2", "t3"]);
});
