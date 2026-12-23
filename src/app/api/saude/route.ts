import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const runtime = "nodejs";
// Sem cache: o Coolify chama de tempos em tempos e precisa da resposta de agora.
export const dynamic = "force-dynamic";

/** Checagem de saúde do Coolify: 200 quando o app responde e o banco também. */
export async function GET() {
  try {
    await db().execute(sql`select 1`);
    return Response.json({ ok: true, banco: "ok" }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false, banco: "erro" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
