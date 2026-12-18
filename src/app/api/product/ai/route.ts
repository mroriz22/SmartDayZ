import { getSessionAccess } from "@/factory";
import { IA_POR_MES, cabeNoTetoDaIa, diaDaVolta, segundosAteProximoMes } from "@/lib/limites";
import { redis, redisKey } from "@/lib/redis";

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

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(req: Request) {
  const ctx = await getSessionAccess();
  if (!ctx) return json({ error: "Sign in to use AI." }, 401);
  if (!ctx.access.allowed) return json({ error: "AI is part of Pro." }, 402);

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ error: "AI isn't set up yet." }, 503);

  let body: { mode?: string; title?: string; note?: string; summary?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid request body" }, 400);
  }

  const tip = body.mode === "tip";
  const userText = tip
    ? String(body.summary ?? "").slice(0, 6000)
    : [`Task: ${String(body.title ?? "").slice(0, 500)}`, body.note ? `Context: ${String(body.note).slice(0, 2000)}` : ""]
        .filter(Boolean)
        .join("\n");

  if (!userText.trim()) return json({ error: "nothing to send" }, 400);

  // Cota por conta por mês (UTC), somando "resolve" e "tip". Sem Redis, segue sem teto.
  if (!(await cabeNoTetoDaIa(redis(), redisKey, ctx.user.id))) {
    const agora = new Date();
    return Response.json(
      {
        error: `You've used this month's ${IA_POR_MES} AI requests. You can use AI again on ${diaDaVolta(agora)}.`,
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
        system_instruction: { parts: [{ text: tip ? PROMPT_TIP : PROMPT_RESOLVE }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        // No temperature: Gemini 3.6 Flash and newer ignore it. The cap leaves room for the thinking.
        generationConfig: { maxOutputTokens: 8192, ...THINKING },
      }),
      signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
    });
    if (!res.ok) {
      console.error("[ia] o modelo respondeu", res.status);
      return json({ error: "AI didn't respond right now. Please try again." }, 502);
    }
    data = await res.json();
  } catch (error) {
    if ((error as { name?: string } | null)?.name === "TimeoutError") {
      console.error("[ia] passou de", TEMPO_MAXIMO_MS, "ms");
      return json({ error: "AI took too long to answer. Please try again." }, 504);
    }
    console.error("[ia] falha na chamada", error instanceof Error ? error.message : error);
    return json({ error: "AI didn't respond right now. Please try again." }, 502);
  }

  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) return json({ error: "AI came back with an empty answer. Please try again." }, 502);
  return json({ text });
}
