/**
 * Roda uma vez quando o servidor sobe. Liga o lembrete antes da 1ª cobrança do teste grátis para os
 * provedores que não avisam o fim do teste (o Asaas, na versão BR): de hora em hora, quem tem o teste
 * acabando nas próximas 60 horas recebe o e-mail uma vez só (src/lib/billing/pro.ts).
 * Liga também o relógio do lembrete na hora (src/lib/product/lembretes-envio.ts), que cria as
 * tabelas dele se faltarem.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { lembrarFimDosTestes } = await import("./lib/billing/pro");
  const rodar = () =>
    lembrarFimDosTestes().catch((e) => console.error("[billing] lembrete do fim do teste", e instanceof Error ? e.message : e));
  // Primeira volta um minuto depois de subir (sem atrasar o servidor), depois de hora em hora.
  setTimeout(rodar, 60_000).unref?.();
  setInterval(rodar, 60 * 60_000).unref?.();

  const { ligarRelogio } = await import("./lib/product/lembretes-envio");
  ligarRelogio();
}
