import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionAccess } from "@/factory";
import { SNAPSHOT_MAX_BYTES, lerTextoAte } from "@/lib/limites";
import { snapshot } from "@/lib/product-schema";

export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

/** Baixa o snapshot do usuário logado. */
export async function GET() {
  const ctx = await getSessionAccess();
  if (!ctx) return json({ error: "unauthenticated" }, 401);

  const rows = await db()
    .select()
    .from(snapshot)
    .where(eq(snapshot.userId, ctx.user.id))
    .limit(1);

  const row = rows[0];
  return json({
    data: row?.data ?? null,
    device: row?.device ?? null,
    updatedAt: row?.updatedAt?.toISOString() ?? null,
  });
}

/**
 * Grava o snapshot. Só quem tem acesso liberado (trial ou pago) sincroniza —
 * o app free continua funcionando, mas guarda os dados só no aparelho.
 */
export async function POST(req: Request) {
  const ctx = await getSessionAccess();
  if (!ctx) return json({ error: "unauthenticated" }, 401);
  if (!ctx.access.allowed) {
    return json({ error: "Cloud sync isn't available on your account." }, 402);
  }

  // Corpo lido como texto e medido antes do JSON.parse: um envio gigante não vai para a memória
  // nem para o banco. A agenda mostra esta mensagem quando recebe 413.
  const texto = await lerTextoAte(req, SNAPSHOT_MAX_BYTES);
  if (texto === null) {
    return json(
      {
        error: `Your planner is too big to sync to the cloud (${SNAPSHOT_MAX_BYTES / 1024 / 1024} MB max). Everything is still saved on this device.`,
      },
      413,
    );
  }

  let body: { data?: unknown; device?: unknown };
  try {
    body = JSON.parse(texto);
  } catch {
    return json({ error: "invalid request body" }, 400);
  }

  const data = body?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return json({ error: "invalid snapshot" }, 400);
  }

  const device = typeof body.device === "string" ? body.device.slice(0, 40) : null;

  await db()
    .insert(snapshot)
    .values({
      id: randomUUID(),
      userId: ctx.user.id,
      data: data as Record<string, unknown>,
      device,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: snapshot.userId,
      set: { data: data as Record<string, unknown>, device, updatedAt: new Date() },
    });

  return json({ ok: true });
}
