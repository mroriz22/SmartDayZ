import { bigserial, index, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/**
 * Estado do produto por usuário: UM snapshot JSON da agenda.
 * Mesmo modelo que o app já usava (last-write-wins por store.updatedAt),
 * só que agora no Postgres da fábrica em vez do Supabase.
 */
export const snapshot = pgTable(
  "snapshot",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    device: text("device"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("snapshot_user_uidx").on(t.userId)],
);

export type Snapshot = typeof snapshot.$inferSelect;

/*
 * Lembrete na hora (Web Push). As tabelas nascem sozinhas quando o servidor sobe
 * (src/lib/product/lembretes-tabelas.ts); mudou aqui, mude lá.
 */

/** O par de chaves que assina os avisos. Um só: trocar derruba os aparelhos já ligados. */
export const lembreteChave = pgTable("lembrete_chave", {
  id: text("id").primaryKey(),
  publica: text("publica").notNull(),
  privada: text("privada").notNull(),
});

/** Um navegador com o lembrete ligado. `userId` só no Pro: aí ele recebe a lista da conta. */
export const lembreteAparelho = pgTable(
  "lembrete_aparelho",
  {
    id: text("id").primaryKey(),
    userId: text("user_id"),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    lingua: text("lingua").notNull().default("en"),
    vistoEm: timestamp("visto_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lembrete_aparelho_user_idx").on(t.userId)],
);

/**
 * Um aviso marcado: do aparelho (sem Pro, só o horário) ou da conta (Pro, com o título que já está
 * na agenda sincronizada). A linha some quando o aviso sai.
 */
export const lembrete = pgTable(
  "lembrete",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    aparelhoId: text("aparelho_id"),
    userId: text("user_id"),
    item: text("item").notNull(),
    em: timestamp("em", { withTimezone: true }).notNull(),
    titulo: text("titulo"),
    corpo: text("corpo"),
  },
  (t) => [
    index("lembrete_em_idx").on(t.em),
    index("lembrete_aparelho_idx").on(t.aparelhoId),
    index("lembrete_user_idx").on(t.userId),
  ],
);
