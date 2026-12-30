/**
 * Páginas públicas: abrem em inglês, sem preço em reais, sem erro no navegador e sem passar da
 * largura da tela. Endereços antigos em português levam à versão BR (e2e/br.spec.ts).
 */
import { aviso, expect, foto, semEstouro, test } from "./apoio";

const OFERTA = /R\$|\bpro\b|\btrial\b|billed|billing|subscri|no card|payment/i;

const PAGINAS = [
  { caminho: "/", nome: "home", titulo: "Your day" },
  { caminho: "/pricing", nome: "pricing", titulo: "SmartDayZ is free for now" },
  { caminho: "/login", nome: "login", titulo: "Sign in to SmartDayZ" },
  { caminho: "/login?modo=cadastro", nome: "cadastro", titulo: "Create your account" },
  { caminho: "/forgot-password", nome: "esqueci", titulo: "Forgot your password?" },
  { caminho: "/terms", nome: "termos", titulo: "Terms of Use" },
  { caminho: "/privacy", nome: "privacidade", titulo: "Privacy" },
  { caminho: "/quiz", nome: "quiz", titulo: "Your day, with direction." },
  { caminho: "/science", nome: "estudos", titulo: "The studies behind SmartDayZ" },
];

for (const p of PAGINAS) {
  test(`${p.caminho} abre em inglês e cabe na tela`, async ({ page }, info) => {
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(e.message));
    const resposta = await page.goto(p.caminho);
    expect(resposta?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 }).first()).toContainText(p.titulo);
    // grátis por enquanto: nenhuma página em inglês oferece Pro, teste ou cobrança
    const texto = await page.locator("body").innerText();
    expect(texto).not.toMatch(OFERTA);
    expect((await page.locator('meta[name="description"]').getAttribute("content")) ?? "").not.toMatch(OFERTA);
    await semEstouro(page);
    await foto(page, info, `pagina-${p.nome}`, true);
    expect(erros, "erro de JavaScript na página").toEqual([]);
  });
}

test("o rodapé leva à versão em português", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Versão em português" }).click();
  await expect(page).toHaveURL(/\/br$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

test("a chamada principal da home leva ao quiz", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start organizing" }).first().click();
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your day, with direction.");
});

test("endereços antigos em português levam à versão BR", async ({ page }) => {
  const trocas: Array<[string, RegExp]> = [
    ["/termos", /\/br\/termos$/],
    ["/privacidade", /\/br\/privacidade$/],
    ["/esqueci", /\/br\/esqueci-a-senha$/],
    ["/redefinir?token=abc", /\/br\/nova-senha\?token=abc$/],
    ["/dashboard", /\/app$/],
  ];
  for (const [velho, novo] of trocas) {
    await page.goto(velho);
    await expect(page, `${velho} deveria levar a ${novo}`).toHaveURL(novo);
  }
});

test("endereço que não existe mostra a página 404", async ({ page }) => {
  const resposta = await page.goto("/pagina-que-nao-existe");
  expect(resposta?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("This page doesn’t exist");
});

test("o aviso antigo da Quack não existe mais", async ({ request }) => {
  expect((await request.post("/api/webhooks/quack", { data: { id: "x", type: "order.paid" } })).status()).toBe(404);
});

test("link de troca de senha sem código avisa em vez de quebrar", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(aviso(page)).toContainText("This link is incomplete");
});

test("termos e privacidade dizem quem opera o app e a lei que vale", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.locator("main")).toContainText("WANESSA MOURA RIBEIRO, Brazilian sole proprietor (MEI), CNPJ 62.561.177/0001-14");
  await expect(page.locator("main")).toContainText("governed by the laws of Brazil");
  await expect(page.getByRole("link", { name: "lab2appz.contato@gmail.com" }).last()).toHaveAttribute("href", "mailto:lab2appz.contato@gmail.com");
  await page.goto("/privacy");
  await expect(page.locator("main")).toContainText("CNPJ 62.561.177/0001-14");
});
