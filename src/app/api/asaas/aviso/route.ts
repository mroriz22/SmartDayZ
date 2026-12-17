import { timingSafeEqual } from "node:crypto";
import { asaasLigado } from "@/lib/asaas/api";
import type { EventoAsaas } from "@/lib/asaas/decidir";
import { receberAviso } from "@/lib/asaas/pro";

export const runtime = "nodejs";

const CABECALHO_DO_TOKEN = "asaas-access-token";

function mesmoTexto(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Avisos do Asaas (pagamento recebido, estorno, assinatura cancelada). Chega pelo roteador
 * único da conta (o Asaas aceita 10 webhooks): o token em asaas-access-token tem que bater com
 * ASAAS_WEBHOOK_TOKEN. Aviso de outro app da conta (externalReference sem o prefixo smartdayz:)
 * é ignorado e responde 200.
 * Aviso válido responde 200 sempre: se a fila do Asaas recebe erro seguido, ela pausa.
 * Um erro de processamento fica no log do servidor.
 */
export async function POST(req: Request) {
  // Asaas desligado: nada a fazer. 200 para o Asaas não ficar tentando de novo.
  if (!asaasLigado()) return Response.json({ ignorado: "pagamento pelo Asaas desligado" });

  const esperado = (process.env.ASAAS_WEBHOOK_TOKEN ?? "").trim();
  if (!esperado) {
    return Response.json({ erro: "ASAAS_WEBHOOK_TOKEN não configurado" }, { status: 500 });
  }
  const recebido = req.headers.get(CABECALHO_DO_TOKEN) ?? "";
  if (!recebido || !mesmoTexto(esperado, recebido)) {
    return Response.json({ erro: "token inválido" }, { status: 401 });
  }

  let evento: EventoAsaas;
  try {
    evento = JSON.parse(await req.text()) as EventoAsaas;
  } catch {
    return Response.json({ erro: "corpo não é JSON" }, { status: 400 });
  }

  try {
    const resultado = await receberAviso(evento);
    return Response.json(resultado);
  } catch (error) {
    console.error("[asaas] aviso não processado", evento.event, error instanceof Error ? error.message : error);
    return Response.json({ resultado: "erro" });
  }
}
