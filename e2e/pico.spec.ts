/**
 * O pico de energia pelo sono: as perguntas do quiz BR, quem não tem folga ou prefere escolher, e
 * refazer pelo perfil da agenda. A conta em si é testada em scripts/testes/sono.test.mjs.
 */
import type { Page } from "@playwright/test";
import { expect, foto, semEstouro, test } from "./apoio";

const grupo = (page: Page, nome: string) => page.getByRole("group", { name: nome });

async function sono(page: Page, nome: string, dorme: string, acorda: string) {
  await grupo(page, nome).getByLabel("Durmo às").selectOption({ label: dorme });
  await grupo(page, nome).getByLabel("Acordo às").selectOption({ label: acorda });
}

const guardado = (page: Page, chave: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), chave);

test("quiz BR: do sono ao pico, e o mesmo pico na agenda", async ({ page }, info) => {
  await page.goto("/br/quiz");
  const continuar = page.getByRole("button", { name: "Continuar", exact: true });
  await continuar.click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A que horas você dorme e acorda?");
  await expect(continuar).toBeDisabled();
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await sono(page, "Nesses dias", "0h", "7h");
  await sono(page, "Nos dias livres", "2h30", "11h");
  await expect(continuar).toBeDisabled();
  await page.getByRole("radio", { name: "Sim", exact: true }).click();
  await expect(page.getByText("Você é mais da noite")).toBeVisible();
  await expect(page.getByText("19h–0h")).toBeVisible();
  await expect(page.getByText(/jet lag social/)).toBeVisible();
  await expect(page.getByText(/Com despertador nos dias livres/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver os estudos" })).toHaveAttribute("href", "/br/estudos");
  await semEstouro(page);
  await foto(page, info, "pico-01-quiz", true);

  await continuar.click();
  await continuar.click();
  await continuar.click();
  await page.getByLabel("Tarefa", { exact: true }).fill("Enviar proposta");
  await page.getByRole("button", { name: /^Adicionar como/ }).click();
  await continuar.click();
  await expect(page.getByText("O que é importante ficou no seu pico (19h–0h).", { exact: false })).toBeVisible();
  await continuar.click();
  await page.getByRole("button", { name: "Começar grátis" }).click();
  await page.waitForURL("**/br/app");
  await expect(page.locator(".peak-rot").first()).toHaveText("19h–24h");
  const agenda = await guardado(page, "agenda.v3");
  expect(agenda.peak).toEqual({ inicio: 19, fim: 24, origem: "sono", tipo: "tarde" });
  expect(agenda.day).toEqual({ inicio: 7, fim: 24 });
  // os horários de sono não vão para a agenda (que sobe para a nuvem no Pro)
  expect(JSON.stringify(agenda)).not.toContain("dormeLivre");
});

test("sem folga a conta não sai, e dá para escolher o horário", async ({ page }) => {
  await page.goto("/br/quiz");
  const continuar = page.getByRole("button", { name: "Continuar", exact: true });
  await continuar.click();
  await page.getByRole("radio", { name: "7", exact: true }).click();
  await expect(page.getByText(/precisa de pelo menos um dia sem hora para acordar/)).toBeVisible();
  await expect(continuar).toBeDisabled();
  await page.getByRole("button", { name: /Trabalho em turnos/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Quando você rende melhor?");
  await page.getByRole("radio", { name: /^Tarde/ }).click();
  await page.getByLabel("Meu dia começa às").selectOption("8");
  await page.getByLabel("e termina às").selectOption("23");
  await expect(page.getByText("12h–17h").last()).toBeVisible();
  await expect(page.getByText(/vem da sua escolha/)).toBeVisible();
  await expect(continuar).toBeEnabled();
  await page.getByRole("button", { name: "Voltar para as perguntas do sono" }).click();
  await expect(continuar).toBeDisabled();
});

test("perfil da agenda: horário médio, refazer as perguntas e ajustar na mão", async ({ page }, info) => {
  await page.goto("/br/app");
  await page.locator("#addTaskBtn").waitFor();
  await page.locator("#profileBtn").click();
  await expect(page.locator("#pfPreview")).toHaveText("10h–15h");
  await expect(page.locator("#pfWhy")).toContainText("Este é um horário médio");
  await semEstouro(page);
  await foto(page, info, "pico-02-perfil");
  await page.locator("#pfRefazer").click();
  await page.waitForURL("**/br/quiz?refazer=1");

  const salvar = page.getByRole("button", { name: "Salvar", exact: true });
  await expect(salvar).toBeDisabled();
  await page.getByRole("radio", { name: "0", exact: true }).click();
  await sono(page, "Nos dias livres", "23h", "7h");
  await page.getByRole("radio", { name: "Não", exact: true }).click();
  await expect(page.getByText("8h–13h")).toBeVisible();
  await semEstouro(page);
  await foto(page, info, "pico-03-refazer", true);
  await salvar.click();
  await page.waitForURL("**/br/app");
  await expect(page.locator(".peak-rot").first()).toHaveText("8h–13h");

  await page.locator("#profileBtn").click();
  await expect(page.locator("#pfWhy")).toHaveText("Estimado pelos seus horários de sono: você é mais da manhã.");
  await page.locator("#pfIni").selectOption("9");
  await page.locator("#pfFim").selectOption("12");
  await expect(page.locator("#pfWhy")).toHaveText("Ajustado na mão.");
  await page.locator("#profileSave").click();
  await expect(page.locator(".peak-rot").first()).toHaveText("9h–12h");
  expect((await guardado(page, "agenda.v3")).peak).toEqual({ inicio: 9, fim: 12, origem: "mao" });
});

test("agenda que já existia adota o pico do quiz sem perder nada, e o perfil antigo continua valendo", async ({ page }) => {
  await page.goto("/br/app");
  await page.locator("#addTaskBtn").waitFor();
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("agenda.v3") ?? "null") ?? {
      contexts: [{ id: "a", name: "Pessoal" }], active: "a", data: { a: { events: [], tasks: [] } }, daysOff: [],
    };
    s.peak = { inicio: 6, fim: 11, janela: "manha", dia: { comeca: 6, termina: 22 } };
    s.day = { inicio: 6, fim: 22 };
    localStorage.setItem("agenda.v3", JSON.stringify(s));
  });
  await page.reload();
  await expect(page.locator(".peak-rot").first()).toHaveText("6h–11h");
  await page.locator("#profileBtn").click();
  await expect(page.locator("#pfWhy")).toContainText("Você escolheu este horário");
  await expect(page.locator("#pfDiaIni")).toHaveValue("6");
  await expect(page.locator("#pfDiaFim")).toHaveValue("22");
});
