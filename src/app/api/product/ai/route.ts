import Anthropic from "@anthropic-ai/sdk";
import { getSessionAccess } from "@/factory";
import { IA_POR_MES, cabeNoTetoDaIa, diaDaVolta, segundosAteProximoMes } from "@/lib/limites";
import { redis, redisKey } from "@/lib/redis";
import { linguaValida, type Lingua } from "@/lib/lingua";

export const runtime = "nodejs";

// Tempo máximo da chamada ao modelo, resposta inteira e sem nova tentativa. A agenda espera um pouco
// mais (35 s). ANTHROPIC_BASE_URL (o SDK lê sozinho) só existe para teste: aponta para um modelo falso local.
const TEMPO_MAXIMO_MS = 25_000;

// Claude Haiku 5.5: US$ 0,10 por milhão de tokens de entrada e US$ 0,50 de saída (pedido até 100 mil
// tokens; preço conferido em 18/12/2026). AI_MODEL troca o modelo; vazio volta para este.
const MODEL = process.env.AI_MODEL?.trim() || "claude-haiku-5-5";

// O Haiku 5.5 pensa antes de responder, e o pensamento conta como saída e entra no max_tokens. Esforço
// "low" deixa essas respostas curtas rápidas e baratas; o teto deixa folga para o pensamento. Sem
// temperature: o Haiku 5.5 recusa (400).
const ESFORCO = "low" as const;
const MAX_TOKENS = 4096;

let clienteAtual: { chave: string; cliente: Anthropic } | null = null;
function cliente(chave: string) {
  if (clienteAtual?.chave !== chave) {
    clienteAtual = { chave, cliente: new Anthropic({ apiKey: chave, maxRetries: 0, timeout: TEMPO_MAXIMO_MS }) };
  }
  return clienteAtual.cliente;
}

const PROMPT_RESOLVE = [
  "You help someone quickly get a task from their planner done.",
  "Always reply in US English, plain and to the point, with no filler and no em dashes.",
  "Give a ready-to-use answer: if it is an email, write the email;",
  "if it is a decision, give your recommendation; if it is research, give the summary.",
  "200 words at most.",
].join(" ");

const PROMPT_TIP = [
  "You are a time management advisor.",
  "The energy peak in the summary is an estimate based on the person's sleep times or on their own choice: treat it as a good place for important work, not as a certainty.",
  "Never promise results, never cite a study or a number that is not in the summary, and give no medical advice.",
  "You get a summary of a period from someone's planner and return ONE practical tip.",
  "Always reply in US English, 120 words at most, no em dashes, without repeating what the summary already points out.",
].join(" ");

// Versão BR (agenda em /br/app): a agenda manda lingua "pt" e a IA responde em português.
const PROMPT_RESOLVE_PT = [
  "Você ajuda uma pessoa a resolver rápido uma tarefa da agenda dela.",
  "Responda sempre em português do Brasil, simples e direto, sem enrolação e sem travessões.",
  "Entregue a resposta pronta para usar: se for um e-mail, escreva o e-mail;",
  "se for uma decisão, dê a sua recomendação; se for uma pesquisa, dê o resumo.",
  "No máximo 200 palavras.",
].join(" ");

const PROMPT_TIP_PT = [
  "Você é uma consultora de gestão do tempo.",
  "O pico de energia do resumo é uma estimativa pelos horários de sono da pessoa ou uma escolha dela: trate como um bom lugar para o que é importante, não como certeza.",
  "Nunca prometa resultado, nunca cite estudo ou número que não esteja no resumo e não dê conselho de saúde.",
  "Você recebe o resumo de um período da agenda de uma pessoa e devolve UMA dica prática.",
  "Responda sempre em português do Brasil, com no máximo 120 palavras, sem travessões e sem repetir o que o resumo já aponta.",
].join(" ");

const ERROS = {
  en: {
    entrar: "Sign in to use AI.",
    pro: "AI isn't available on your account.",
    semChave: "AI isn't set up yet.",
    cota: (dia: string) => `You've used this month's ${IA_POR_MES} AI requests. You can use AI again on ${dia}.`,
    falhou: "AI didn't respond right now. Please try again.",
    demorou: "AI took too long to answer. Please try again.",
    vazia: "AI came back with an empty answer. Please try again.",
    recusou: "AI can't help with this one. Try rewording the task.",
    tarefa: "Task",
    contexto: "Context",
  },
  pt: {
    entrar: "Entre na sua conta para usar a IA.",
    pro: "A IA faz parte do Pro.",
    semChave: "A IA ainda não está configurada.",
    cota: (dia: string) => `Você já usou os ${IA_POR_MES} pedidos de IA deste mês. A IA volta em ${dia}.`,
    falhou: "A IA não respondeu agora. Tente de novo.",
    demorou: "A IA demorou demais para responder. Tente de novo.",
    vazia: "A IA voltou sem resposta. Tente de novo.",
    recusou: "A IA não pode ajudar com este pedido. Tente escrever a tarefa de outro jeito.",
    tarefa: "Tarefa",
    contexto: "Contexto",
  },
} satisfies Record<Lingua, unknown>;

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(req: Request) {
  // o corpo vem antes da conta só para saber a língua das respostas
  let body: { mode?: string; title?: string; note?: string; summary?: string; lingua?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const lingua = linguaValida(body?.lingua);
  const e = ERROS[lingua];

  const ctx = await getSessionAccess();
  if (!ctx) return json({ error: e.entrar }, 401);
  if (!ctx.access.allowed) return json({ error: e.pro }, 402);

  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return json({ error: e.semChave }, 503);

  if (!body) return json({ error: "invalid request body" }, 400);

  const tip = body.mode === "tip";
  const userText = tip
    ? String(body.summary ?? "").slice(0, 6000)
    : [`${e.tarefa}: ${String(body.title ?? "").slice(0, 500)}`, body.note ? `${e.contexto}: ${String(body.note).slice(0, 2000)}` : ""]
        .filter(Boolean)
        .join("\n");

  if (!userText.trim()) return json({ error: "nothing to send" }, 400);

  // Cota por conta por mês (UTC), somando "resolve" e "tip". Sem Redis, segue sem teto.
  if (!(await cabeNoTetoDaIa(redis(), redisKey, ctx.user.id))) {
    const agora = new Date();
    return Response.json(
      {
        error: e.cota(diaDaVolta(agora, lingua)),
      },
      { status: 429, headers: { "retry-after": String(segundosAteProximoMes(agora)) } },
    );
  }

  let resposta: Anthropic.Message;
  try {
    resposta = await cliente(key).messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      output_config: { effort: ESFORCO },
      system: lingua === "pt" ? (tip ? PROMPT_TIP_PT : PROMPT_RESOLVE_PT) : tip ? PROMPT_TIP : PROMPT_RESOLVE,
      messages: [{ role: "user", content: userText }],
    });
  } catch (error) {
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      console.error("[ia] passou de", TEMPO_MAXIMO_MS, "ms");
      return json({ error: e.demorou }, 504);
    }
    if (error instanceof Anthropic.APIError) console.error("[ia] o modelo respondeu", error.status ?? "sem status");
    else console.error("[ia] falha na chamada", error instanceof Error ? error.message : error);
    return json({ error: e.falhou }, 502);
  }

  // O Haiku 5.5 não tem modelo reserva no servidor: a recusa volta como aviso para reescrever a tarefa.
  if (resposta.stop_reason === "refusal") {
    console.warn("[ia] o modelo recusou", resposta.stop_details?.category ?? "sem categoria");
    return json({ error: e.recusou }, 422);
  }

  // A resposta pode começar com blocos de pensamento (vazios): só o texto vai para a agenda.
  const text = resposta.content
    .filter((bloco): bloco is Anthropic.TextBlock => bloco.type === "text")
    .map((bloco) => bloco.text)
    .join("")
    .trim();

  if (!text) return json({ error: e.vazia }, 502);
  return json({ text });
}
