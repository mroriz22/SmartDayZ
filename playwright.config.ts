import { defineConfig, devices } from "@playwright/test";

/**
 * Teste de ponta a ponta do SmartDayZ no navegador, em celular (390 px) e computador (1440 px).
 * Roda contra um app já de pé, em E2E_BASE_URL (padrão http://127.0.0.1:3000).
 * E2E_CHROMIUM aponta um Chromium do sistema quando o do Playwright não está instalado.
 * Como subir o app e rodar: docs/e2e.md (ou scripts/e2e-local.sh).
 */
const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const chromium = process.env.E2E_CHROMIUM;

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // Um por vez: o login tem limite de tentativas por endereço e a caixa de e-mail falsa usa uma porta só.
  workers: 1,
  fullyParallel: false,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e-relatorio" }]],
  outputDir: "e2e-resultados",
  use: {
    baseURL: base,
    locale: "en-US",
    timezoneId: "America/New_York",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...(chromium ? { launchOptions: { executablePath: chromium, args: ["--no-sandbox"] } } : {}),
  },
  projects: [
    { name: "celular", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    { name: "pc", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});
