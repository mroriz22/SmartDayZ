import { getSessionAccess } from "@/factory";

export const runtime = "nodejs";

const MODEL = process.env.AI_MODEL ?? "gemini-2.0-flash";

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
    : [`Tarefa: ${String(body.title ?? "").slice(0, 500)}`, body.note ? `Contexto: ${String(body.note).slice(0, 2000)}` : ""]
        .filter(Boolean)
        .join("\n");

  if (!userText.trim()) return json({ error: "nothing to send" }, 400);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: tip ? PROMPT_TIP : PROMPT_RESOLVE }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 800 },
      }),
    },
  );

  if (!res.ok) {
    return json({ error: "AI didn't respond right now. Please try again." }, 502);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) return json({ error: "A IA voltou vazia." }, 502);
  return json({ text });
}
