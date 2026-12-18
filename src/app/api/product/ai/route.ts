import { getSessionAccess } from "@/factory";
import { IA_POR_MES, cabeNoTetoDaIa, diaDaVolta, segundosAteProximoMes } from "@/lib/limites";
import { redis, redisKey } from "@/lib/redis";
import { linguaValida, type Lingua } from "@/lib/lingua";

export const runtime = "nodejs";

// GEMINI_API_URL só existe para teste: aponta a chamada para um servidor falso local.
const API = (process.env.GEMINI_API_URL?.trim() || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");

// Tempo máximo da chamada ao modelo, resposta inteira. A agenda espera um pouco mais (35 s).
const TEMPO_MAXIMO_MS = 25_000;

// Stable Flash listed at ai.google.dev/gemini-api/docs/models (checked 2026-12-18).
// AI_MODEL overrides it; an empty AI_MODEL falls back to this default.
const MODEL = process.env.AI_MODEL?.trim() || "gemini-3.8-flash";

// Gemini 3 and later think before answering, and that thinking counts toward maxOutputTokens.
// LOW keeps these short answers quick. Gemini 2.x rejects thinkingLevel, so only 3+ gets it.
const THINKING =
  Number(/^gemini-(\d+)/.exec(MODEL)?.[1] ?? 0) >= 3 ? { thinkingConfig: { thinkingLevel: "LOW" } } : {};

const PROMPT_RESOLVE = [
  "You help someone quickly get a task from their planner done.",
  "Always reply in US English, plain and to the point, with no filler and no em dashes.",
  "Give a ready-to-use answer: if it is an email, write the email;",
  "if it is a decision, give your recommendation; if it is research, give the summary.",
  "200 words at most.",
].join(" ");

const PROMPT_TIP = [
  "You are a time management advisor grounded in chronobiology.",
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
  "Você é uma consultora de gestão do tempo com base em cronobiologia.",
  "Você recebe o resumo de um período da agenda de uma pessoa e devolve UMA dica prática.",
  "Responda sempre em português do Brasil, com no máximo 120 palavras, sem travessões e sem repetir o que o resumo já aponta.",
].join(" ");

const ERROS = {
  en: {
    entrar: "Sign in to use AI.",
    pro: "AI is part of Pro.",
    semChave: "AI isn't set up yet.",
    cota: (dia: string) => `You've used this month's ${IA_POR_MES} AI requests. You can use AI again on ${dia}.`,
    falhou: "AI didn't respond right now. Please try again.",
    demorou: "AI took too long to answer. Please try again.",
    vazia: "AI came back with an empty answer. Please try again.",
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

  const key = process.env.GEMINI_API_KEY;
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

  let data: { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  try {
    const res = await fetch(`${API}/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: lingua === "pt" ? (tip ? PROMPT_TIP_PT : PROMPT_RESOLVE_PT) : tip ? PROMPT_TIP : PROMPT_RESOLVE }],
        },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        // No temperature: Gemini 3.6 Flash and newer ignore it. The cap leaves room for the thinking.
        generationConfig: { maxOutputTokens: 8192, ...THINKING },
      }),
      signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
    });
    if (!res.ok) {
      console.error("[ia] o modelo respondeu", res.status);
      return json({ error: e.falhou }, 502);
    }
    data = await res.json();
  } catch (error) {
    if ((error as { name?: string } | null)?.name === "TimeoutError") {
      console.error("[ia] passou de", TEMPO_MAXIMO_MS, "ms");
      return json({ error: e.demorou }, 504);
    }
    console.error("[ia] falha na chamada", error instanceof Error ? error.message : error);
    return json({ error: e.falhou }, 502);
  }

  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) return json({ error: e.vazia }, 502);
  return json({ text });
}
