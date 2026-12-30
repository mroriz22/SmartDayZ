/**
 * Proteções de antes do beta: cota mensal e tempo máximo da IA (com um modelo falso local), limite de
 * tamanho do salvar na nuvem e a hora em que o pico acaba. Os limites do "esqueci a senha" ficam em
 * senha.spec.ts, junto da caixa de e-mail falsa.
 * A IA só roda com E2E_IA_PORT e o app apontando ANTHROPIC_BASE_URL para essa porta (scripts/e2e-local.sh).
 */
import type { Page } from "@playwright/test";
import { abrirIaFalsa, criarContaNaPagina, esperarAgenda, expect, foto, novoEmail, test } from "./apoio";

const portaIa = Number(process.env.E2E_IA_PORT || 0);

/** "January 1": o dia 1º do mês seguinte (UTC), quando a cota da IA volta. */
function diaDaVolta() {
  const agora = new Date();
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Abre a tarefa nova, marca "Delegate to team/AI" e pede a resposta da IA. */
async function resolverComIa(page: Page, titulo: string) {
  await page.locator("#addTaskBtn").click();
  await expect(page.locator("#overlay")).toHaveClass(/open/);
  await page.locator("#tkTitle").fill(titulo);
  await page.locator("#tkMore summary").click();
  await page.locator("#tkAiBtn").click();
  await page.locator("#tkResolveBtn").click();
  await expect(page.locator("#aiResultOverlay")).toHaveClass(/open/);
}

test.describe("IA do Pro com o modelo falso", () => {
  test.skip(!portaIa, "precisa de E2E_IA_PORT e do app com ANTHROPIC_BASE_URL nessa porta");

  let ia: Awaited<ReturnType<typeof abrirIaFalsa>>;
  test.beforeAll(async () => {
    ia = await abrirIaFalsa(portaIa);
  });
  test.afterAll(async () => {
    await ia?.fechar();
  });

  test("responde na agenda e para na cota de 60 pedidos do mês", async ({ page }, info) => {
    const base = String(info.project.use.baseURL);
    await criarContaNaPagina(page, base, novoEmail(`ia-${info.project.name}`));
    await page.goto("/app");
    await esperarAgenda(page, true);

    await test.step("a resposta da IA aparece na janela", async () => {
      await resolverComIa(page, "Write the launch email");
      await expect(page.locator("#aiResultBody")).toHaveText("Fake answer: Task: Write the launch email");
      const ultimo = ia.pedidos[ia.pedidos.length - 1];
      expect(ultimo.comChave).toBe(true);
      expect(ultimo.modelo).toBe("claude-haiku-5-5");
      expect(ultimo.esforco).toBe("low");
      await foto(page, info, "ia-1-resposta");
      await page.locator("#aiResultClose").click();
    });

    await test.step("mais 59 pedidos passam; o 61º volta 429 com o dia em que a cota volta", async () => {
      for (let i = 2; i <= 60; i++) {
        const r = await page.request.post("/api/product/ai", { data: { title: `Task ${i}` } });
        expect(r.status(), `pedido ${i}`).toBe(200);
      }
      const barrado = await page.request.post("/api/product/ai", { data: { mode: "tip", summary: "A busy week." } });
      expect(barrado.status()).toBe(429);
      expect(Number(barrado.headers()["retry-after"])).toBeGreaterThan(0);
      expect((await barrado.json()).error).toBe(
        `You've used this month's 60 AI requests. You can use AI again on ${diaDaVolta()}.`,
      );
    });

    await test.step("na agenda, o botão mostra o aviso do teto", async () => {
      const antes = ia.pedidos.length;
      await page.locator("#tkResolveBtn").click();
      await expect(page.locator("#aiResultBody")).toContainText("this month's 60 AI requests");
      await expect(page.locator("#aiResultBody")).toHaveClass(/err/);
      await expect(page.locator("#tkResolveBtn")).toHaveText("Resolve with AI now");
      expect(ia.pedidos.length, "o pedido barrado não chega ao modelo").toBe(antes);
      await foto(page, info, "ia-2-teto");
    });
  });

  test("resposta vazia do modelo vira aviso em inglês", async ({ page }, info) => {
    await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail(`ia-vazia-${info.project.name}`));
    const r = await page.request.post("/api/product/ai", { data: { title: "[empty] Plan the week" } });
    expect(r.status()).toBe(502);
    expect((await r.json()).error).toBe("AI came back with an empty answer. Please try again.");
  });

  test("recusa do modelo vira aviso para reescrever a tarefa", async ({ page }, info) => {
    await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail(`ia-recusa-${info.project.name}`));
    const r = await page.request.post("/api/product/ai", { data: { title: "[refusal] Plan the week" } });
    expect(r.status()).toBe(422);
    expect((await r.json()).error).toBe("AI can't help with this one. Try rewording the task.");
  });

  test("modelo travado: a rota desiste em 25 s e o Generating... termina com aviso", async ({ page }, info) => {
    test.skip(info.project.name === "celular", "o mesmo caminho no computador basta; leva 25 s");
    await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail("ia-lenta"));
    await page.goto("/app");
    await esperarAgenda(page, true);
    const inicio = Date.now();
    await resolverComIa(page, "[slow] Plan the offsite");
    await expect(page.locator("#tkResolveBtn")).toHaveText("Generating...");
    await expect(page.locator("#aiResultBody")).toHaveText(
      "Couldn't generate it: AI took too long to answer. Please try again.",
      { timeout: 40_000 },
    );
    const levou = Date.now() - inicio;
    expect(levou).toBeGreaterThan(24_000);
    expect(levou).toBeLessThan(34_000);
    await expect(page.locator("#tkResolveBtn")).toHaveText("Resolve with AI now");
  });
});

test.describe("salvar na nuvem com limite de tamanho", () => {
  /** Agenda no formato agenda.v3 com um campo de enchimento até passar de 2 MB. */
  function agendaGrande() {
    return {
      contexts: [{ id: "c1", name: "Pessoal" }],
      active: "c1",
      data: { c1: { events: [], tasks: [] } },
      daysOff: [],
      updatedAt: Date.now(),
      enchimento: "x".repeat(2_200_000),
    };
  }

  test("a rota recusa acima de 2 MB com 413 e aceita o tamanho normal", async ({ page }, info) => {
    await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail(`nuvem-api-${info.project.name}`));
    const grande = await page.request.post("/api/product/snapshot", { data: { data: agendaGrande(), device: "Web" } });
    expect(grande.status()).toBe(413);
    expect((await grande.json()).error).toBe(
      "Your planner is too big to sync to the cloud (2 MB max). Everything is still saved on this device.",
    );
    const normal = await page.request.post("/api/product/snapshot", {
      data: { data: { ...agendaGrande(), enchimento: "x".repeat(1_000_000) }, device: "Web" },
    });
    expect(normal.status()).toBe(200);
  });

  test("a agenda avisa com clareza quando a nuvem recusa por tamanho", async ({ page }, info) => {
    await criarContaNaPagina(page, String(info.project.use.baseURL), novoEmail(`nuvem-tela-${info.project.name}`));
    await page.addInitScript((agenda) => {
      if (!localStorage.getItem("agenda.v3")) localStorage.setItem("agenda.v3", agenda);
    }, JSON.stringify(agendaGrande()));
    await page.goto("/app");
    await esperarAgenda(page, true);
    await expect(page.locator("#toast")).toContainText("too big to sync to the cloud");
    await expect(page.locator("#syncChip")).toHaveText("sync failed");
    await expect(page.locator("#syncChip")).toHaveAttribute("title", /too big to sync/);
    await foto(page, info, "nuvem-grande");
  });
});

test("fim do pico: a hora em que o pico acaba já fica fora dele", async ({ page }) => {
  // Sem perfil e sem quiz, o pico é o horário médio do estudo: 10 AM–3 PM.
  await page.goto("/app");
  await esperarAgenda(page, false);
  await page.locator("#addTaskBtn").click();
  const dica = page.locator("#tkPeakHint");
  await expect(dica).toContainText("10 AM–3 PM");
  for (const [hora, dentro] of [
    ["09:59", false],
    ["10:00", true],
    ["14:59", true],
    ["15:00", false],
    ["15:30", false],
  ] as const) {
    await page.locator("#tkTime").fill(hora);
    if (dentro) await expect(dica, hora).toHaveClass(/show/);
    else await expect(dica, hora).not.toHaveClass(/show/);
  }
});
