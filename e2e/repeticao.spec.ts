/**
 * Repetição: tarefa e compromisso que se repetem. Cada dia é um item à parte (marcar feito hoje não
 * mexe em amanhã), editar e apagar perguntam se é só o dia ou daqui em diante, e o .ics leva a regra
 * (RRULE) em vez de um item por dia. Roda sem conta: a agenda guarda tudo no aparelho.
 */
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test, esperarAgenda, foto, semEstouro } from "./apoio";

type Item = { id: string; serie?: string; dia?: string; title: string; time: string; done: boolean; date?: string; due?: string };
type Serie = {
  id: string;
  tipo: string;
  regra: { freq: string };
  de: string;
  ate: string | null;
  pula: string[];
  modelo: { title: string; time: string };
};

/** Um dia contado no navegador (no fuso do teste), em AAAA-MM-DD. */
function dia(page: Page, n: number): Promise<string> {
  return page.evaluate((n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }, n);
}

/** O que a agenda ativa guardou no aparelho. */
function guardado(page: Page): Promise<{ events: Item[]; tasks: Item[]; series: Serie[] }> {
  return page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("agenda.v3") || "{}");
    const d = s.data[s.active];
    return { events: d.events, tasks: d.tasks, series: d.series || [] };
  });
}

/** Abre um dia pelo calendário: volta para o mês de hoje e avança o que precisar. */
async function abrirDia(page: Page, ds: string) {
  await page.locator(".tabs button[data-view='agenda']").click();
  await page.locator("#todayBtn").click();
  const [y, m, d] = ds.split("-").map(Number);
  const mes = new Date(y, m - 1, d).toLocaleString("en-US", { month: "long" }) + " " + y;
  for (let i = 0; i < 3 && (await page.locator("#monthLabel").textContent()) !== mes; i++) await page.locator("#nextMonth").click();
  await expect(page.locator("#monthLabel")).toHaveText(mes);
  await page.locator("#days .day:not(.muted)", { has: page.locator(`span:text-is("${d}")`) }).first().click();
}

/** Abre o card do item na Matriz do dia (é ali que se edita). */
async function editarNaMatriz(page: Page, ds: string, titulo: string) {
  await abrirDia(page, ds);
  await page.locator(".tabs button[data-view='matrix']").click();
  await page.locator(".acard", { hasText: titulo }).first().click();
  await expect(page.locator("#overlay")).toHaveClass(/open/);
}

const VITAMINAS = "Take vitamins";

test("tarefa todo dia: cada dia à parte, editar daqui em diante, apagar um dia ou daqui em diante", async ({ page }, info) => {
  await page.goto("/app");
  await esperarAgenda(page, false);
  const [hoje, d1, d2, d3, d4, d5, d6] = await Promise.all([0, 1, 2, 3, 4, 5, 6].map((n) => dia(page, n)));

  await test.step("cria a tarefa que se repete todo dia", async () => {
    await page.locator("#addTaskBtn").click();
    await page.locator("#tkTitle").fill(VITAMINAS);
    await page.locator("#tkTime").fill("08:00");
    await expect(page.locator("#tkDueField")).toBeVisible();
    await page.locator("#tkRep").selectOption("day");
    // o que se repete vence no próprio dia: o prazo some e o formulário explica
    await expect(page.locator("#tkDueField")).toBeHidden();
    await expect(page.locator("#tkRepHint")).toHaveText("Each one is due on its own day.");
    await semEstouro(page);
    await foto(page, info, "rep-01-tarefa-todo-dia");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#overlay")).not.toHaveClass(/open/);
    await expect(page.locator("#toast")).toContainText(`“${VITAMINAS}” repeats every day`);
  });

  await test.step("a lista mostra só o de hoje, e cada dia da semana já tem o seu", async () => {
    await expect(page.locator("#taskList .task", { hasText: VITAMINAS })).toHaveCount(1);
    await expect(page.locator("#statTasks")).toHaveText("1");
    await expect(page.locator("#taskList .task", { hasText: VITAMINAS }).getByRole("img", { name: "Repeats every day" })).toBeVisible();
    const g = await guardado(page);
    expect(g.series).toHaveLength(1);
    expect(g.tasks.filter((t) => t.serie).map((t) => t.dia).sort()).toEqual([hoje, d1, d2, d3, d4, d5, d6]);
    await expect(page.locator("#dayList .day-task", { hasText: VITAMINAS })).toBeVisible();
  });

  await test.step("recarregar a página não duplica nem perde a rotina", async () => {
    await page.reload();
    await esperarAgenda(page, false);
    await expect(page.locator("#taskList .task", { hasText: VITAMINAS })).toHaveCount(1);
    const g = await guardado(page);
    expect(g.series).toHaveLength(1);
    expect(g.tasks.filter((t) => t.serie)).toHaveLength(7);
  });

  await test.step("marcar hoje como feito não mexe em amanhã", async () => {
    await page.locator("#taskList .task", { hasText: VITAMINAS }).locator(".check").click();
    await expect(page.locator("#taskList")).toContainText("Done (1)");
    await abrirDia(page, d1);
    await expect(page.locator("#dayList .day-task:not(.done)", { hasText: VITAMINAS })).toBeVisible();
    const g = await guardado(page);
    expect(g.tasks.find((t) => t.dia === hoje)?.done).toBe(true);
    expect(g.tasks.find((t) => t.dia === d1)?.done).toBe(false);
  });

  await test.step("amanhã em diante às 9h: hoje continua às 8h", async () => {
    await editarNaMatriz(page, d1, VITAMINAS);
    await expect(page.locator("#tkRep")).toHaveValue("day");
    await expect(page.locator("#repEscopo")).toBeVisible();
    await expect(page.locator("#repEscopoDia")).toBeChecked();
    await foto(page, info, "rep-02-editar-dia-da-serie");
    await page.locator("#tkTime").fill("09:00");
    await page.locator("#repEscopo label", { hasText: "This and following days" }).click();
    await page.locator("#saveBtn").click();
    await expect(page.locator("#overlay")).not.toHaveClass(/open/);
    const g = await guardado(page);
    expect(g.series).toHaveLength(2);
    const velha = g.series.find((s) => s.de === hoje);
    const nova = g.series.find((s) => s.de === d1);
    expect(velha?.ate).toBe(hoje);
    expect(nova?.modelo.time).toBe("09:00");
    const porDia = Object.fromEntries(g.tasks.filter((t) => t.title === VITAMINAS).map((t) => [t.due, t]));
    expect(porDia[hoje].time).toBe("08:00");
    expect(porDia[hoje].done).toBe(true);
    for (const ds of [d1, d2, d3, d4, d5, d6]) expect(porDia[ds]?.time, ds).toBe("09:00");
    expect(g.tasks.filter((t) => t.title === VITAMINAS)).toHaveLength(7);
  });

  await test.step("só depois de amanhã muda o nome: os outros dias ficam", async () => {
    await editarNaMatriz(page, d2, VITAMINAS);
    await page.locator("#tkTitle").fill("Take vitamins with lunch");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#overlay")).not.toHaveClass(/open/);
    const g = await guardado(page);
    expect(g.tasks.find((t) => t.due === d2)?.title).toBe("Take vitamins with lunch");
    expect(g.tasks.find((t) => t.due === d3)?.title).toBe(VITAMINAS);
    expect(g.series).toHaveLength(2);
  });

  await test.step("mudar a repetição vale daqui em diante", async () => {
    await editarNaMatriz(page, d3, VITAMINAS);
    await page.locator("#tkRep").selectOption("week");
    await expect(page.locator("#repEscopoDia")).toBeDisabled();
    await expect(page.locator("#repEscopoSeg")).toBeChecked();
    await expect(page.locator("#repEscopoNota")).toHaveText("A change to how it repeats applies to this and the following days.");
    // fecha sem salvar: nada muda
    await page.locator("#cancelBtn").click();
    expect((await guardado(page)).series).toHaveLength(2);
  });

  await test.step("apaga só um dia: a série não recria esse dia", async () => {
    await abrirDia(page, d3);
    await page.locator("#dayList .day-task", { hasText: VITAMINAS }).locator(".del").click();
    await expect(page.locator("#repDelOverlay")).toHaveClass(/open/);
    await expect(page.locator("#repDelTitulo")).toHaveText(`Delete “${VITAMINAS}”?`);
    await expect(page.locator("#repDelRegra")).toHaveText("It repeats every day.");
    await semEstouro(page);
    await foto(page, info, "rep-03-apagar");
    await page.locator("#repDelDia").click();
    await expect(page.locator("#repDelOverlay")).not.toHaveClass(/open/);
    await expect(page.locator("#toast")).toContainText("The other days stay.");
    await expect(page.locator("#dayList")).not.toContainText(VITAMINAS);
    // abrir o dia de novo não traz o item de volta
    await abrirDia(page, d4);
    await abrirDia(page, d3);
    await expect(page.locator("#dayList")).not.toContainText(VITAMINAS);
    const g = await guardado(page);
    expect(g.tasks.some((t) => t.due === d3 && t.title === VITAMINAS)).toBe(false);
    expect(g.tasks.some((t) => t.due === d4 && t.title === VITAMINAS)).toBe(true);
  });

  await test.step("apaga daqui em diante: a série para na véspera", async () => {
    await abrirDia(page, d5);
    await page.locator("#dayList .day-task", { hasText: VITAMINAS }).locator(".del").click();
    await page.locator("#repDelSeg").click();
    await expect(page.locator("#toast")).toContainText("no longer repeats");
    const g = await guardado(page);
    expect(g.tasks.filter((t) => t.title === VITAMINAS).map((t) => t.due).sort()).toEqual([hoje, d1, d4]);
    expect(g.series.find((s) => s.de === d1)?.ate).toBe(d4);
    await abrirDia(page, d6);
    await expect(page.locator("#dayList")).not.toContainText(VITAMINAS);
    await semEstouro(page);
  });
});

test("compromisso de segunda a sexta: só nos dias úteis, com etiqueta, e o .ics leva a regra", async ({ page }, info) => {
  // ?pro=1 liga o Pro de teste (só no 127.0.0.1): a exportação e o relatório são do Pro
  await page.goto("/app?pro=1");
  await esperarAgenda(page, false);
  const hoje = await dia(page, 0);
  // um sábado daqui a umas três semanas e a segunda seguinte, no fuso do navegador
  const fimDeSemana = await page.evaluate(() => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + 21);
    while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
    const seg = new Date(d);
    seg.setDate(d.getDate() + 2);
    const f = (x: Date) => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
    return { sabado: f(d), segunda: f(seg), rotulo: "Monday, " + seg.toLocaleString("en-US", { month: "long" }) + " " + seg.getDate() };
  });

  await test.step("o campo diz o dia da semana e do mês da data escolhida", async () => {
    await page.locator("#addEventBtn").click();
    await page.locator("#evDate").fill("2027-01-31");
    await expect(page.locator("#evRep option[value='week']")).toHaveText("Every week on Sunday");
    await expect(page.locator("#evRep option[value='month']")).toHaveText("Every month on the 31st");
    await page.locator("#evDate").fill(hoje);
  });

  await test.step("cria o compromisso nos dias úteis", async () => {
    await page.locator("#evTitle").fill("Standup");
    await page.locator("#evTime").fill("09:30");
    await page.locator("#evRep").selectOption("weekdays");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#toast")).toContainText("“Standup” repeats every weekday (Mon–Fri)");
    const g = await guardado(page);
    const dias = g.events.filter((e) => e.title === "Standup").map((e) => e.date as string);
    expect(dias.length).toBeGreaterThanOrEqual(4);
    for (const ds of dias) {
      const [y, m, d] = ds.split("-").map(Number);
      const semana = new Date(y, m - 1, d).getDay();
      expect(semana >= 1 && semana <= 5, `${ds} é dia útil`).toBe(true);
    }
    // o dia aberto depois de salvar é o primeiro dia útil, com a etiqueta da repetição
    await expect(page.locator("#dayList .item", { hasText: "Standup" }).locator(".badge-chip.rep")).toHaveText("Weekdays");
    await semEstouro(page);
    await foto(page, info, "rep-04-compromisso-dias-uteis", true);
  });

  await test.step("dias úteis a partir de um sábado começam na segunda", async () => {
    await page.locator("#addEventBtn").click();
    await page.locator("#evTitle").fill("Team sync");
    await page.locator("#evDate").fill(fimDeSemana.sabado);
    await page.locator("#evTime").fill("14:00");
    await page.locator("#evRep").selectOption("weekdays");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#toast")).toContainText(`“Team sync” repeats every weekday (Mon–Fri), starting ${fimDeSemana.rotulo}`);
    // a agenda abre na segunda, que já tem o compromisso
    await expect(page.locator("#dayList .item", { hasText: "Team sync" })).toBeVisible();
    const g = await guardado(page);
    expect(g.series.find((s) => s.modelo.title === "Team sync")?.de).toBe(fimDeSemana.sabado);
    expect(g.events.filter((e) => e.title === "Team sync").map((e) => e.date)).toEqual([fimDeSemana.segunda]);
  });

  await test.step("o .ics leva uma regra por série, a partir do primeiro dia de verdade", async () => {
    await page.locator("#exportBtn").click();
    await expect(page.locator("#exportOverlay")).toHaveClass(/open/);
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#exportIcs").click()]);
    const ics = readFileSync(await download.path(), "utf8");
    expect(ics.match(/SUMMARY:Standup/g)).toHaveLength(1);
    const teamSync = ics.split("BEGIN:VEVENT").find((b) => b.includes("SUMMARY:Team sync")) || "";
    expect(teamSync).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
    expect(teamSync).toContain("DTSTART:" + fimDeSemana.segunda.replace(/-/g, "") + "T140000");
    await page.keyboard.press("Escape");
  });

  await test.step("apagar a partir do primeiro dia tira a série inteira", async () => {
    await abrirDia(page, fimDeSemana.segunda);
    await page.locator("#dayList .item", { hasText: "Team sync" }).locator(".del").click();
    await page.locator("#repDelSeg").click();
    let g = await guardado(page);
    expect(g.series.some((s) => s.modelo.title === "Team sync")).toBe(false);
    expect(g.events.some((e) => e.title === "Team sync")).toBe(false);

    const primeiro = g.events.filter((e) => e.title === "Standup").map((e) => e.date as string).sort()[0];
    await abrirDia(page, primeiro);
    await page.locator("#dayList .item", { hasText: "Standup" }).locator(".del").click();
    await page.locator("#repDelSeg").click();
    g = await guardado(page);
    expect(g.series).toHaveLength(0);
    expect(g.events.some((e) => e.title === "Standup")).toBe(false);
  });

  await test.step("o relatório não trata o dia da rotina como prazo", async () => {
    await page.locator("#addTaskBtn").click();
    await page.locator("#tkTitle").fill("Water plants");
    // fora do pico padrão (10h às 15h), para só o prazo poder virar sugestão
    await page.locator("#tkTime").fill("08:00");
    await page.locator("#tkRep").selectOption("day");
    await page.locator("#saveBtn").click();
    await expect(page.locator("#overlay")).not.toHaveClass(/open/);
    await page.locator(".tabs button[data-view='report']").click();
    const sugestoes = page.locator("#reportBody .panel.suggest:not(.ai-tip)");
    await expect(sugestoes).toBeVisible();
    await expect(sugestoes).not.toContainText("Water plants");
  });
});
