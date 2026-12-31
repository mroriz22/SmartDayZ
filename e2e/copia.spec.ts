/**
 * Cópia da agenda: guardar um arquivo ou um texto e trazer de volta, sem conta e de graça. No iPhone,
 * levar a agenda para o app instalado, que abre vazio. Roda sem conta; só o último teste usa uma.
 */
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { criarContaNaPagina, expect, foto, novoEmail, outroAparelho, semEstouro, test } from "./apoio";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const L = {
  "/app": {
    guardar: "Save a copy", trazer: "Bring my copy", confirma: "Bring this copy", nenhuma: "You haven't saved a copy yet.",
    baixou: "Copy downloaded.", tem: /^Copy from .+ at .+: 5 events, 1 task and 1 repeating item\.$/, troca: "It replaces what's on this device: 1 event.",
    pronto: "Done. Your planner is on this device.", desfeito: "Undone.", cortada: "may have been cut off", vazia: "Nothing came through",
    ja: "Already have a copy of your planner?", convite: "Your planner is only in this browser.", vazio: "opens empty", passo2: "Copied. Now step 2.",
    instalado: "Used SmartDayZ in Safari?", sete: "7 days",
  },
  "/br/app": {
    guardar: "Guardar uma cópia", trazer: "Trazer minha cópia", confirma: "Trazer esta cópia", nenhuma: "Você ainda não guardou nenhuma cópia.",
    baixou: "Cópia baixada.", tem: /^Cópia de .+, às .+: 5 compromissos, 1 tarefa e 1 item que se repete\.$/, troca: "Ela entra no lugar do que está neste aparelho: 1 compromisso.",
    pronto: "Pronto. Sua agenda está neste aparelho.", desfeito: "Desfeito.", cortada: "pode ter vindo cortado", vazia: "Não veio nada",
    ja: "Já tem uma cópia da sua agenda?", convite: "Sua agenda está só neste navegador.", vazio: "abre vazio", passo2: "Copiado. Agora o passo 2.",
    instalado: "Já usava o SmartDayZ no Safari?", sete: "7 dias",
  },
} as const;
type Caminho = keyof typeof L;

/** Põe uma agenda no aparelho (uma vez só: recarregar não a traz de volta) e tira o convite do lembrete da frente. */
async function comAgenda(page: Page, eventos: number, extra: Record<string, unknown> = {}) {
  await page.addInitScript(
    ({ eventos, extra }) => {
      if (localStorage.getItem("teste:semeado")) return;
      localStorage.setItem("teste:semeado", "1");
      localStorage.setItem("smartdayz:lembrete:agora-nao", "1");
      if (!eventos) return;
      const d = new Date(), dois = (n: number) => String(n).padStart(2, "0");
      const hoje = `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
      const marcas = { done: false, doneAt: null, quad: null, sos: false, imp: false, urg: false, ai: false };
      const cheia = eventos > 1;
      localStorage.setItem("agenda.v3", JSON.stringify({
        contexts: [{ id: "p1", name: "Pessoal" }], active: "p1", daysOff: [], updatedAt: 1, peak: { inicio: 9, fim: 12, origem: "mao" },
        data: { p1: {
          events: Array.from({ length: eventos }, (_, i) => ({ id: "e" + i, title: `Item "${i}" <b>&</b>`, date: hoje, time: `${dois(9 + i)}:00`, note: "<i>nota</i>", ...marcas })),
          tasks: cheia ? [{ id: "t0", title: "Tarefa", start: hoje, due: null, time: "08:00", ...marcas }] : [],
          series: cheia ? [{ id: "s0", tipo: "event", regra: { freq: "day" }, de: hoje, ate: null, pula: [], modelo: { title: "Rotina", time: "07:00", note: "", sos: false, imp: false, urg: false, ai: false } }] : [],
        } },
        ...extra,
      }));
    },
    { eventos, extra },
  );
}
const guardada = (page: Page) =>
  page.evaluate(() => { const s = JSON.parse(localStorage.getItem("agenda.v3") || "null"); if (s) delete s.updatedAt; return s; });
async function abrir(page: Page, caminho: Caminho) {
  await page.goto(caminho);
  await expect(page.locator("#todayStr")).not.toBeEmpty();
}
async function abrirCopia(page: Page) {
  await page.locator("#exportBtn").click();
  await expect(page.locator("#exportOverlay")).toHaveClass(/open/);
}

for (const caminho of Object.keys(L) as Caminho[]) {
  const t = L[caminho];
  const nome = caminho === "/app" ? "en" : "br";

  test(`${caminho}: guarda o arquivo, perde tudo e traz de volta`, async ({ page }, info) => {
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await comAgenda(page, 5);
    await abrir(page, caminho);
    await abrirCopia(page);
    await expect(page.locator("#copiaMsg")).toHaveText(t.nenhuma);
    await expect(page.locator("#copiaIphone")).toBeHidden();
    const [baixado] = await Promise.all([page.waitForEvent("download"), page.locator("#copiaGuardar").click()]);
    expect(baixado.suggestedFilename()).toMatch(/^smartdayz-\d{4}-\d\d-\d\d\.json$/);
    const arquivo = await baixado.path();
    await expect(page.locator("#copiaMsg")).toContainText(t.baixou);
    await semEstouro(page);
    await foto(page, info, `copia-${nome}`);
    const antes = await guardada(page);
    expect(JSON.parse(readFileSync(arquivo, "utf8")).store.data).toEqual(antes.data);

    // limpou os dados do navegador
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("teste:semeado", "1"); });
    await page.reload();
    await expect(page.locator("#copiaJa")).toContainText(t.ja);
    await foto(page, info, `copia-vazia-${nome}`, true);
    await page.locator("#copiaJa button").click();
    await expect(page.locator("#copiaTrazerBox")).toBeVisible();
    await expect(page.locator("#copiaGuardar")).toBeHidden();
    await page.locator("#copiaArquivo").setInputFiles(arquivo);
    await expect(page.locator("#copiaTem")).toHaveText(t.tem);
    await expect(page.locator("#copiaTroca")).toBeHidden(); // não havia nada para trocar
    await foto(page, info, `copia-confere-${nome}`);
    await page.locator("#copiaConfirma").click();
    await expect(page.locator("#copiaMsg")).toHaveText(t.pronto);
    await expect(page.locator("#copiaDesfaz")).toBeHidden();
    expect(await guardada(page)).toEqual(antes);
    await page.locator("#exportClose").click();
    await expect(page.locator("#dayList .item .t").first()).toBeVisible();
    await expect(page.locator("#dayList")).toContainText('Item "0" <b>&</b>');
    await page.reload();
    await expect(page.locator("#dayList")).toContainText('Item "0" <b>&</b>');
    expect(erros, "erro de JavaScript na página").toEqual([]);
  });

  test(`${caminho}: texto errado avisa, texto certo troca a agenda e dá para desfazer`, async ({ page }, info) => {
    await comAgenda(page, 1);
    await abrir(page, caminho);
    const antes = await guardada(page);
    const outra = { ...antes, data: { p1: { events: Array.from({ length: 5 }, (_, i) => ({ ...antes.data.p1.events[0], id: "n" + i })), tasks: [{ id: "t9", title: "x", start: null, due: null, time: "" }], series: [] } } };
    outra.data.p1.series.push({ id: "s9", tipo: "event", regra: { freq: "day" }, de: antes.data.p1.events[0].date, ate: null, pula: [], modelo: { title: "Rotina", time: "07:00" } } as never);
    const texto = JSON.stringify({ app: "smartdayz", copia: 1, feitaEm: new Date().toISOString(), store: outra });
    await abrirCopia(page);
    await page.locator("#copiaTrazer").click();
    await page.locator("#copiaLer").click();
    await expect(page.locator("#copiaErro")).toContainText(t.vazia);
    await page.locator("#copiaColar").fill(texto.slice(0, -30));
    await page.locator("#copiaLer").click();
    await expect(page.locator("#copiaErro")).toContainText(t.cortada);
    expect(await guardada(page)).toEqual(antes);
    await page.locator("#copiaColar").fill(texto);
    await expect(page.locator("#copiaTem")).toHaveText(t.tem);
    await expect(page.locator("#copiaTroca")).toContainText(t.troca);
    await foto(page, info, `copia-troca-${nome}`);
    await page.locator("#copiaCancela").click();
    expect(await guardada(page)).toEqual(antes);
    await page.locator("#copiaTrazer").click();
    await page.locator("#copiaColar").fill(texto);
    await page.locator("#copiaConfirma").click();
    await expect(page.locator("#copiaMsg")).toHaveText(t.pronto);
    expect((await guardada(page)).data.p1.events.filter((e: { serie?: string }) => !e.serie)).toHaveLength(5);
    await page.reload(); // o desfazer continua lá depois de fechar a agenda
    await abrirCopia(page);
    await page.locator("#copiaDesfaz").click();
    await expect(page.locator("#copiaMsg")).toContainText(t.desfeito);
    expect(await guardada(page)).toEqual(antes);
    await expect(page.locator("#copiaDesfaz")).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem("agenda.v3.antes"))).toBeNull();
  });

  test(`${caminho}: o convite aparece para quem tem o que perder, uma vez por mês`, async ({ page }, info) => {
    await comAgenda(page, 5);
    await abrir(page, caminho);
    const convite = page.locator("#copiaConvite");
    await expect(convite).toContainText(t.convite);
    await semEstouro(page);
    await foto(page, info, `copia-convite-${nome}`, true);
    await page.locator("#copiaNao").click();
    await expect(convite).toBeHidden();
    await page.reload();
    await expect(page.locator("#dayList .item").first()).toBeVisible();
    await expect(convite).toBeHidden();
    const ha31 = new Date(Date.now() - 31 * 86400000).toISOString();
    await page.evaluate((d) => localStorage.setItem("smartdayz:copia:agora-nao", d), ha31);
    await page.reload();
    await expect(convite).toBeVisible();
    await Promise.all([page.waitForEvent("download"), page.locator("#copiaSim").click()]);
    await expect(page.locator("#toast")).toContainText(t.baixou);
    await expect(convite).toBeHidden();
  });

  test(`${caminho}: no iPhone, a agenda vai junto para o app instalado`, async ({ browser }, info) => {
    const deIphone = async (instalado: boolean) => {
      const c = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: IPHONE, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
      await c.route(/lab2appz|facebook\.(com|net)|google/, (r) => r.abort());
      const p = await c.newPage();
      await p.addInitScript((instalado) => {
        const w = window as unknown as { __texto?: string };
        Object.defineProperty(navigator, "standalone", { get: () => instalado });
        if (!instalado) delete (window as { PushManager?: unknown }).PushManager; // no Safari, só o app instalado recebe aviso
        Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t: string) => { w.__texto = t; } } });
      }, instalado);
      return p;
    };
    const safari = await deIphone(false);
    await comAgenda(safari, 5);
    await abrir(safari, caminho);
    await safari.locator("#installBtn").click();
    await expect(safari.locator("#copiaIphone")).toContainText(t.vazio);
    await expect(safari.locator("#copiaSub")).toContainText(t.sete);
    await safari.locator("#copiaLevar").click();
    await expect(safari.locator("#copiaLevou")).toHaveText(t.passo2);
    await semEstouro(safari);
    await foto(safari, info, `copia-iphone-${nome}`);
    const texto = await safari.evaluate(() => (window as unknown as { __texto: string }).__texto);

    const app = await deIphone(true);
    await abrir(app, caminho);
    await expect(app.locator("#copiaJa")).toContainText(t.instalado);
    await app.locator("#copiaJa button").click();
    await expect(app.locator("#copiaIphone")).toBeHidden();
    await app.locator("#copiaColar").fill(texto);
    await app.locator("#copiaConfirma").click();
    await expect(app.locator("#copiaMsg")).toHaveText(t.pronto);
    expect(await guardada(app)).toEqual(await guardada(safari));

    // do lembrete, que manda instalar, também se chega à cópia
    await safari.locator("#exportClose").click();
    await safari.locator("#lembBtn").click();
    await safari.locator("#lembLevar").click();
    await expect(safari.locator("#copiaIphone")).toBeVisible();
    await safari.context().close();
    await app.context().close();
  });
}

test("um arquivo com HTML escondido não roda nada", async ({ page }) => {
  await comAgenda(page, 1);
  await abrir(page, "/app");
  const mau = '<img src=x onerror="window.__pegou=1">';
  const texto = await page.evaluate((mau) => {
    const s = JSON.parse(localStorage.getItem("agenda.v3") || "null"), e = s.data.p1.events[0];
    s.contexts[0].name = mau;
    s.data.p1.events = [{ ...e, title: mau, note: mau }, { ...e, id: "x1", time: mau }, { ...e, id: "x2", time: '9:00" onclick="window.__pegou=1' }];
    s.data.p1.tasks = [{ id: mau, title: mau, start: e.date, due: e.date, time: mau }];
    s.peak = { inicio: 9, fim: 12, origem: mau };
    return JSON.stringify({ app: "smartdayz", copia: 1, feitaEm: new Date().toISOString(), store: s });
  }, mau);
  await abrirCopia(page);
  await page.locator("#copiaTrazer").click();
  await page.locator("#copiaColar").fill(texto);
  await expect(page.locator("#copiaTem")).toContainText("Damaged items left out: 3.");
  await page.locator("#copiaConfirma").click();
  await page.locator("#exportClose").click();
  await expect(page.locator("#dayList .item .t")).toHaveText(mau);
  await page.locator(".tabs button[data-view='matrix']").click();
  await page.locator(".tabs button[data-view='agenda']").click();
  expect(await page.evaluate(() => (window as unknown as { __pegou?: number }).__pegou)).toBeUndefined();
  expect(await page.locator("#app img[src='x'], .main img[src='x'], #dayList img, #ctxBar img").count()).toBe(0);
});

test("grátis em inglês não fala do Pro; na versão BR, guardar sozinho e exportar abrem a oferta", async ({ page }, info) => {
  await comAgenda(page, 5);
  await abrir(page, "/app");
  await abrirCopia(page);
  await expect(page.locator("#copiaExport")).toBeHidden();
  expect(await page.locator("#exportOverlay").innerText()).not.toMatch(/\bpro\b|trial|payment|unlock/i);

  await page.addInitScript(() => {
    const w = window as unknown as { __eventos: unknown[][]; lab2j: (...a: unknown[]) => void };
    w.__eventos = [];
    w.lab2j = (...a) => void w.__eventos.push(a);
  });
  await abrir(page, "/br/app");
  await page.waitForLoadState("networkidle");
  await abrirCopia(page);
  await expect(page.locator("#copiaProTexto")).toContainText("R$ 19,90");
  await page.locator("#exportIcs").click();
  await expect(page.locator("#exportOverlay")).not.toHaveClass(/open/);
  await expect(page.locator("#upsellOverlay")).toHaveClass(/open/);
  await expect(page.locator("#upsellTitle")).toHaveText("Exportar agenda");
  await foto(page, info, "copia-exportar-br");
  await page.locator("#upsellClose").click();
  await abrirCopia(page);
  await page.locator("#copiaSozinho").click();
  await expect(page.locator("#paywallOverlay")).toHaveClass(/open/);
  const eventos = await page.evaluate(() => (window as unknown as { __eventos: unknown[][] }).__eventos);
  expect(eventos).toEqual([["evento", "guardar_sozinho"]]);
});

test("com a conta do Pro, a cópia trazida chega ao outro aparelho", async ({ page, browser }, info) => {
  const saude = await page.request.get("/api/saude");
  test.skip(!saude.ok(), "precisa do app de pé, com banco");
  await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail(`copia-${info.project.name}`));
  const eu = await (await page.request.get("/api/factory/me")).json();
  test.skip(!eu.access.allowed, "precisa do app com TRIAL_DAYS maior que zero");
  await comAgenda(page, 1);
  await abrir(page, "/app");
  await expect(page.locator("#syncChip")).toHaveClass(/is-ok/);
  await expect(page.locator("#copiaConvite")).toBeHidden();
  const texto = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("agenda.v3") || "null");
    s.data.p1.events[0].title = "Veio da cópia";
    return JSON.stringify({ app: "smartdayz", copia: 1, feitaEm: "2026-01-01T00:00:00.000Z", store: { ...s, updatedAt: 1 } });
  });
  await abrirCopia(page);
  await expect(page.locator("#copiaSub")).toContainText("already saved to your account");
  await expect(page.locator("#copiaPro")).toBeHidden();
  await page.locator("#copiaTrazer").click();
  await page.locator("#copiaColar").fill(texto);
  await expect(page.locator("#copiaTroca")).toContainText("Your other devices get this copy too.");
  const salvou = page.waitForResponse((r) => r.url().includes("/api/product/snapshot") && r.request().method() === "POST" && r.ok());
  await page.locator("#copiaConfirma").click();
  await salvou;
  const outro = await outroAparelho(browser, info);
  const p2 = await outro.newPage();
  await outro.addCookies(await page.context().cookies());
  await abrir(p2, "/app");
  await expect(p2.locator("#dayList")).toContainText("Veio da cópia");
  await outro.close();
});
