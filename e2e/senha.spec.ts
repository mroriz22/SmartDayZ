/**
 * Esqueci a senha, de ponta a ponta: pede o link, o e-mail chega, cria a senha nova e entra com ela.
 * Precisa do app de pé com SMTP_HOST=127.0.0.1, SMTP_PORT=$E2E_SMTP_PORT e SMTP_USER vazio
 * (scripts/e2e-local.sh já sobe assim). Sem E2E_SMTP_PORT o teste é pulado.
 */
import { SENHA, abrirCaixaDeEmail, aviso, expect, test, criarContaPelaApi, entrarPelaTela, esperarAgenda, foto, novoEmail } from "./apoio";

const porta = Number(process.env.E2E_SMTP_PORT || 0);

test.describe("troca de senha pelo e-mail", () => {
  test.skip(!porta, "precisa de E2E_SMTP_PORT e do app mandando e-mail para essa porta");

  let caixa: Awaited<ReturnType<typeof abrirCaixaDeEmail>>;
  test.beforeAll(async () => {
    caixa = await abrirCaixaDeEmail(porta);
  });
  test.afterAll(async () => {
    await caixa?.fechar();
  });

  test("pede o link, troca a senha e entra com a nova", async ({ page, request }, info) => {
    const email = novoEmail(`senha-${info.project.name}`);
    const nova = "outra-senha-456";
    await criarContaPelaApi(request, String(info.project.use.baseURL), email);

    await test.step("pede o link em Forgot password", async () => {
      await page.goto("/login");
      await page.getByRole("link", { name: "Forgot password?" }).click();
      await expect(page).toHaveURL(/\/forgot-password$/);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByRole("button", { name: "Send the link" }).click();
      await expect(page.getByRole("status")).toBeVisible();
      await foto(page, info, "senha-1-pedido");
    });

    const link = await test.step("o e-mail chega em inglês, com a marca e o link", async () => {
      const m = await caixa.esperar(email);
      expect(m.assunto).toBe("Reset your SmartDayZ password");
      expect(m.texto).toContain("valid for 1 hour");
      expect(m.html).toContain("Made by Wanessa Ribeiro");
      const achado = /https?:\/\/[^\s"<>]+\/reset-password\?token=[^\s"<>]+/.exec(m.texto)?.[0];
      expect(achado, "o e-mail precisa ter o link de troca").toBeTruthy();
      const u = new URL(achado!);
      return u.pathname + u.search;
    });

    await test.step("cria a senha nova pelo link", async () => {
      await page.goto(link);
      await page.getByLabel("New password", { exact: true }).fill(nova);
      await page.getByLabel("Repeat new password").fill(nova);
      await page.getByRole("button", { name: "Save new password" }).click();
      await expect(page.getByRole("status")).toContainText("Password changed");
      await foto(page, info, "senha-2-trocada");
    });

    await test.step("o mesmo link não vale de novo", async () => {
      await page.goto(link);
      await page.getByLabel("New password", { exact: true }).fill("mais-uma-senha-789");
      await page.getByLabel("Repeat new password").fill("mais-uma-senha-789");
      await page.getByRole("button", { name: "Save new password" }).click();
      await expect(aviso(page)).toBeVisible();
    });

    await test.step("a senha antiga não entra mais", async () => {
      await entrarPelaTela(page, email, SENHA);
      await expect(aviso(page)).toBeVisible();
    });

    await test.step("a senha nova entra na agenda", async () => {
      // o login tem limite de tentativas seguidas: espera a janela curta passar
      await page.waitForTimeout(11_000);
      await entrarPelaTela(page, email, nova);
      await page.waitForURL("**/app");
      await esperarAgenda(page, true);
    });
  });
});
