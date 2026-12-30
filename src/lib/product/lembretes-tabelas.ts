import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * As tabelas do lembrete na hora. Só cria o que falta, então roda toda vez que o servidor sobe
 * (src/instrumentation.ts) e ninguém precisa aplicar nada no banco à mão.
 */
const TABELAS = [
  `CREATE TABLE IF NOT EXISTS "lembrete_chave" (
    "id" text PRIMARY KEY NOT NULL,
    "publica" text NOT NULL,
    "privada" text NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "lembrete_aparelho" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text REFERENCES "user"("id") ON DELETE CASCADE,
    "endpoint" text NOT NULL,
    "p256dh" text NOT NULL,
    "auth" text NOT NULL,
    "lingua" text DEFAULT 'en' NOT NULL,
    "visto_em" timestamptz DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "lembrete" (
    "id" bigserial PRIMARY KEY NOT NULL,
    "aparelho_id" text REFERENCES "lembrete_aparelho"("id") ON DELETE CASCADE,
    "user_id" text REFERENCES "user"("id") ON DELETE CASCADE,
    "item" text NOT NULL,
    "em" timestamptz NOT NULL,
    "titulo" text,
    "corpo" text,
    CONSTRAINT "lembrete_dono" CHECK (("aparelho_id" IS NULL) <> ("user_id" IS NULL))
  )`,
  `CREATE INDEX IF NOT EXISTS "lembrete_aparelho_user_idx" ON "lembrete_aparelho" ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "lembrete_em_idx" ON "lembrete" ("em")`,
  `CREATE INDEX IF NOT EXISTS "lembrete_aparelho_idx" ON "lembrete" ("aparelho_id")`,
  `CREATE INDEX IF NOT EXISTS "lembrete_user_idx" ON "lembrete" ("user_id")`,
];

let pronto: Promise<void> | null = null;

/** Uma vez por processo. Se falhar (banco fora do ar), a próxima chamada tenta de novo. */
export function garantirTabelas(): Promise<void> {
  pronto ??= db()
    .transaction(async (tx) => {
      // dois servidores subindo juntos (troca de versão): um espera o outro
      await tx.execute(sql`SELECT pg_advisory_xact_lock(7236001)`);
      await tx.execute(sql`SET LOCAL client_min_messages = warning`); // sem um aviso por tabela que já existe
      for (const t of TABELAS) await tx.execute(sql.raw(t));
    })
    .catch((e) => {
      pronto = null;
      throw e;
    });
  return pronto;
}
