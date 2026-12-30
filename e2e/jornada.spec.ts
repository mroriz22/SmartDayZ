/**
 * Jornada principal, do anúncio à conta apagada: home → quiz → cadastro com teste do Pro → agenda
 * (tarefa, matriz, compromisso, feito) → mesma conta em outro aparelho → janela da conta → apagar.
 * E o caminho grátis: quiz → "Start for free" → agenda sem conta.
 */
import type { Page } from "@playwright/test";
import {
  SENHA,
  aviso,
  expect,
  test,
  entrarPelaTela,
  esperarAgenda,
  foto,
  novoEmail,
  outroAparelho,
  preencherCadastro,
  criarContaNaPagina,
  semEstouro,
} from "./apoio";

const TAREFA_DO_QUIZ = "Send proposal to client";

/** Responde o quiz com uma tarefa urgente e importante e para na escolha do plano. */
async function fazerQuiz(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Start organizing" }).first().click();
  await expect(page).toHaveURL(/\/quiz$/);
  const continuar = page.getByRole("button", { name: "Continue", exact: true });

  await page.getByPlaceholder("Your name").fill("Ana");
  await continuar.click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("When do you sleep and wake up?");
  await expect(continuar).toBeDisabled();
  await page.getByRole("radio", { name: "5", exact: true }).click();
  const [comHora, livres] = [page.getByRole("group", { name: "On those days" }), page.getByRole("group", { name: "On your free days" })];
  await comHora.getByLabel("I fall asleep at").selectOption({ label: "11:00 PM" });
  await comHora.getByLabel("I wake up at").selectOption({ label: "7:00 AM" });
  await livres.getByLabel("I fall asleep at").selectOption({ label: "11:30 PM" });
  await livres.getByLabel("I wake up at").selectOption({ label: "7:30 AM" });
  await page.getByRole("radio", { name: "No", exact: true }).click();
  await expect(page.getByText("You lean toward mornings")).toBeVisible();
  await expect(page.getByText("9 AM–2 PM")).toBeVisible();
  await continuar.click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Which planner");
  await page.getByRole("radiogroup", { name: "Planner" }).getByRole("radio").first().click();
  await continuar.click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Urgent and important");
  await continuar.click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Which task");
  await page.getByLabel("Task", { exact: true }).fill(TAREFA_DO_QUIZ);
  await page.getByRole("button", { name: /^Add as/ }).click();
  await expect(page.getByText(TAREFA_DO_QUIZ).first()).toBeVisible();
  await continuar.click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your day already has direction.");
  await continuar.click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your planner is ready.");
  await semEstouro(page);
}

function quadrante(page: Page, nome: string) {
  return page.locator(".quad", { has: page.locator(".qname", { hasText: nome }) });
}

test("jornada principal: quiz, cadastro, agenda, conta grátis e apagar a conta", async ({ page }, info) => {
  const email = novoEmail(info.project.name);
  const tarefa = "Reply to the landlord";
  const compromisso = "Team call";

  await test.step("home → quiz → cadastro, sem oferta do Pro", async () => {
    await fazerQuiz(page);
    await foto(page, info, "01-quiz-planos");
    await expect(page.getByText(/\bPro\b|trial/)).toHaveCount(0);
    await page.getByRole("button", { name: "Start for free" }).click();
    await page.waitForURL("**/app");
    await esperarAgenda(page, false);
    await page.goto("/login?modo=cadastro");
  });

  await test.step("cria a conta e cai na agenda grátis, com a tarefa do quiz", async () => {
    await preencherCadastro(page, email);
    await expect(page.locator("#proBadge")).toBeHidden();
    await expect(page.locator("#contaBtn")).toBeVisible();
    const eu = await (await page.request.get("/api/factory/me")).json();
    expect(eu.access.status, "a conta nova não gasta o teste").toBe("none");
    expect(eu.access.trialEndsAt).toBeNull();
    await expect(page.locator("#taskList")).toContainText(TAREFA_DO_QUIZ);
    await semEstouro(page);
    await foto(page, info, "02-agenda-depois-do-quiz");
  });

  await test.step("cria uma tarefa urgente e importante", async () => {
    await page.locator("#addTaskBtn").click();
    await expect(page.locator("#overlay")).toHaveClass(/open/);
    await page.locator("#tkTitle").fill(tarefa);
    await page.locator("#tkTime").fill("10:00");
    await page.locator("#tkImpBtn").click();
    await page.locator("#tkUrgBtn").click();
    // antes de salvar, o formulário já diz para onde a tarefa vai
    await expect(page.locator("#tkMarkDest")).toContainText("Goes to Do now");
    await foto(page, info, "03-nova-tarefa");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#overlay")).not.toHaveClass(/open/);
    await expect(page.locator("#taskList")).toContainText(tarefa);
    await expect(page.locator("#statTasks")).toHaveText("2");
    // o rótulo já decide o quadrante, e a agenda avisa onde a tarefa caiu
    await expect(page.locator("#toast")).toContainText("Do now");
  });

  await test.step("a matriz já mostra as duas tarefas em Do now", async () => {
    await page.locator(".tabs button[data-view='matrix']").click();
    await expect(quadrante(page, "Do now").locator(".acard", { hasText: TAREFA_DO_QUIZ })).toBeVisible();
    await expect(quadrante(page, "Do now").locator(".acard", { hasText: tarefa })).toBeVisible();
    await semEstouro(page);
    await foto(page, info, "04-matriz", true);
  });

  await test.step("cria um compromisso de hoje", async () => {
    await page.locator(".tabs button[data-view='agenda']").click();
    await page.locator("#addEventBtn").click();
    await page.locator("#evTitle").fill(compromisso);
    await page.locator("#evTime").fill("11:30");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#dayList")).toContainText(compromisso);
    await expect(page.locator("#statEvents")).toHaveText("1");
    await foto(page, info, "05-dia-com-compromisso", true);
  });

  await test.step("marca a tarefa como feita", async () => {
    await page.locator("#taskList .task", { hasText: tarefa }).locator(".check").click();
    await expect(page.locator("#taskList")).toContainText("Done (1)");
    await expect(page.locator("#statTasks")).toHaveText("1");
  });

  await test.step("função travada avisa sem oferecer o Pro nem falar de pagamento", async () => {
    for (const abrir of ["#exportBtn", ".tabs button[data-view='report']", ".ctx-add"]) {
      await page.locator(abrir).click();
      const janela = page.locator("#upsellOverlay");
      await expect(janela).toHaveClass(/open/);
      await expect(janela).toContainText("available right now");
      expect(await janela.innerText()).not.toMatch(/\bpro\b|trial|payment|unlock/i);
      await expect(page.locator("#upsellCta")).toBeHidden();
      if (abrir === "#exportBtn") await foto(page, info, "05-travada");
      await page.locator("#upsellClose").click();
    }
  });

  await test.step("a janela da conta não oferece o Pro", async () => {
    await page.locator("#contaBtn").click();
    const janela = page.locator("#paywallOverlay");
    await expect(janela).toHaveClass(/open/);
    await expect(janela).toContainText("SmartDayZ is free");
    await page.waitForLoadState("networkidle");
    expect(await janela.innerText()).not.toMatch(/\bpro\b|trial|payment|subscri/i);
    await semEstouro(page);
    await foto(page, info, "06-conta");
  });

  await test.step("apaga a conta digitando DELETE", async () => {
    page.once("dialog", (d) => d.accept("DELETE"));
    await page.locator("#pwApagar, #pwApagar2").filter({ visible: true }).first().click();
    await expect(page.locator("#toast")).toContainText("Account deleted");
    await expect(page.locator("#loginBtn")).toBeVisible();
  });

  await test.step("a conta apagada não entra mais", async () => {
    await entrarPelaTela(page, email, SENHA);
    await expect(aviso(page)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

test("quem já estava no teste segue com tudo até o fim, com a nuvem, sem oferta do Pro", async ({ page, browser }, info) => {
  const email = novoEmail(`antiga-${info.project.name}`);
  // o cadastro direto do login ainda dá o teste antigo, como nas contas criadas antes de 24/12/2026
  await criarContaNaPagina(page, String(info.project.use.baseURL), email);
  await page.goto("/app");
  await esperarAgenda(page, true);
  await page.locator("#addTaskBtn").click();
  await page.locator("#tkTitle").fill("Reply to the landlord");
  await page.locator("#tkTime").fill("10:00");
  await page.locator("#saveBtn").click();

  await test.step("outro aparelho entra e vê a mesma tarefa", async () => {
    await expect(page.locator("#syncChip")).toHaveText("synced", { timeout: 30_000 });
    const contexto = await outroAparelho(browser, info);
    const outro = await contexto.newPage();
    await entrarPelaTela(outro, email, SENHA);
    await outro.waitForURL("**/app");
    await esperarAgenda(outro, true);
    await expect(outro.locator("#taskList")).toContainText("Reply to the landlord");
    await contexto.close();
  });

  await expect(page.locator("#proBadge")).toBeHidden();
  await page.locator("#contaBtn").click();
  await expect(page.locator("#pwActiveMsg")).toContainText("Every feature is on for");
  expect(await page.locator("#paywallOverlay").innerText()).not.toMatch(/\bpro\b|trial|payment|subscri/i);
  await semEstouro(page);
  await foto(page, info, "09-conta-antiga");
});

test("cadastro pela janela da agenda também nasce grátis", async ({ page }, info) => {
  await page.goto("/app");
  await esperarAgenda(page, false);
  await page.locator("#loginBtn").click();
  await page.locator("#pwToggleMode").click();
  await expect(page.locator("#pwLoginSub")).toHaveText("Create your SmartDayZ account. It's free.");
  await page.locator("#pwEmail").fill(novoEmail(`janela-${info.project.name}`));
  await page.locator("#pwPass").fill(SENHA);
  await page.locator("#pwAuthBtn").click();
  await expect(page.locator("#contaBtn")).toBeVisible();
  const eu = await (await page.request.get("/api/factory/me")).json();
  expect(eu.access.status).toBe("none");
});

test("caminho grátis: quiz → Start for free → agenda sem conta", async ({ page }, info) => {
  await fazerQuiz(page);
  await page.getByRole("button", { name: "Start for free" }).click();
  await page.waitForURL("**/app");
  await esperarAgenda(page, false);
  await expect(page.locator("#taskList")).toContainText(TAREFA_DO_QUIZ);
  await expect(page.locator("#proBadge")).toBeHidden();
  await semEstouro(page);
  await foto(page, info, "07-agenda-gratis");
});

test("agenda vazia mostra por onde começar, e no celular o dia vem antes do calendário", async ({ page }, info) => {
  await page.goto("/app");
  await esperarAgenda(page, false);
  await expect(page.locator("#taskList")).toContainText("No tasks yet");
  if (info.project.name === "celular") {
    const dia = await page.locator("#dayPanel").boundingBox();
    const calendario = await page.locator(".cal-panel").boundingBox();
    expect(dia && calendario && dia.y < calendario.y).toBe(true);
  }
  await semEstouro(page);
  await foto(page, info, "08-agenda-vazia", true);
  await page.getByRole("button", { name: "+ Add your first task" }).click();
  await expect(page.locator("#overlay")).toHaveClass(/open/);
  await expect(page.locator("#formTask")).toBeVisible();
  await expect(page.getByLabel("What needs doing")).toBeFocused();
});
