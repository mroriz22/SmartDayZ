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

  await expect(page.getByRole("heading", { level: 1 })).toContainText("When do you do your best work?");
  await page.getByRole("radio", { name: /^Morning/ }).click();
  await page.getByLabel("My day starts at").selectOption("8");
  await page.getByLabel("and ends at").selectOption("18");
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

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Choose how you want to continue.");
  await semEstouro(page);
}

function quadrante(page: Page, nome: string) {
  return page.locator(".quad", { has: page.locator(".qname", { hasText: nome }) });
}

test("jornada principal: quiz, cadastro, agenda, outro aparelho e apagar a conta", async ({ page, browser }, info) => {
  const email = novoEmail(info.project.name);
  const tarefa = "Reply to the landlord";
  const compromisso = "Team call";

  await test.step("home → quiz → escolhe o Pro", async () => {
    await fazerQuiz(page);
    await foto(page, info, "01-quiz-planos");
    await page.getByRole("button", { name: "Start free trial" }).click();
    await expect(page).toHaveURL(/\/login\?modo=cadastro&plano=pro/);
  });

  await test.step("cria a conta e cai na agenda com o teste do Pro e a tarefa do quiz", async () => {
    await preencherCadastro(page, email);
    await expect(page.locator("#proBadge")).toBeVisible();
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

  await test.step("a nuvem guarda tudo: outro aparelho entra e vê os mesmos itens", async () => {
    await expect(page.locator("#syncChip")).toHaveText("synced", { timeout: 30_000 });
    const contexto = await outroAparelho(browser, info);
    const outro = await contexto.newPage();
    await entrarPelaTela(outro, email, SENHA);
    await outro.waitForURL("**/app");
    await esperarAgenda(outro, true);
    await expect(outro.locator("#taskList")).toContainText(TAREFA_DO_QUIZ);
    await expect(outro.locator("#taskList")).toContainText(tarefa);
    await expect(outro.locator("#dayList")).toContainText(compromisso);
    await contexto.close();
  });

  await test.step("a janela da conta mostra o teste do Pro", async () => {
    await page.locator("#proBadge").click();
    await expect(page.locator("#paywallOverlay")).toHaveClass(/open/);
    await expect(page.locator("#pwActiveMsg")).toContainText("free Pro trial");
    const status = await (await page.request.get("/api/billing/status")).json();
    if (!status.configurado) {
      // Sem provedor de pagamento: a conta avisa, direto ou ao tocar em assinar, sem erro.
      const aviso = page.getByText("Payments are being set up").first();
      if (!(await aviso.isVisible())) {
        const assinar = page.locator("#pwSubscribe, #pwSubscribeTrial").filter({ visible: true }).first();
        if (await assinar.count()) await assinar.click();
      }
      await expect(aviso).toBeVisible();
    }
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
