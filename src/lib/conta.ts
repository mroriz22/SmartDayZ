import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, schema } from "@/lib/db";
import { podeMandarLinkDeSenha } from "@/lib/limites";
import { snapshot } from "@/lib/product-schema";
import { redis, redisKey } from "@/lib/redis";
import { enviarEmail } from "./email";
import { emailDeSenha } from "./mensagens";
import { rota, type Lingua } from "./lingua";

const HORAS_DO_LINK = 1;
const PREFIXO = "senha:";

export function tokenDeSenha(): { token: string; marca: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, marca: PREFIXO + createHash("sha256").update(token).digest("hex") };
}

/**
 * Pede a redefinição: se o e-mail existe, grava um link de uma hora e manda. Devolve sempre
 * o mesmo, exista ou não a conta (não revela quem tem cadastro). Lança SemSmtp sem e-mail.
 * Passou do limite por e-mail ou por IP (lib/limites.ts): não manda nada, sem avisar quem pediu.
 * O SMTP é o Gmail da Lab2AppZ, que outros apps usam e que manda o aviso de cobrança do teste.
 */
export async function pedirRedefinicaoDeSenha(
  email: string,
  base: string,
  ip: string | null = null,
  lingua: Lingua = "en",
): Promise<void> {
  const endereco = email.trim().toLowerCase();
  if (!endereco.includes("@")) return;
  if (!(await podeMandarLinkDeSenha(redis(), redisKey, endereco, ip))) {
    console.warn("[conta] link de senha barrado pelo limite por e-mail ou por IP");
    return;
  }
  const usuario = await db().query.user.findFirst({ where: eq(schema.user.email, endereco) });
  if (!usuario) return;
  const { token, marca } = tokenDeSenha();
  const agora = new Date();
  await db()
    .insert(schema.verification)
    .values({
      id: randomUUID(),
      identifier: marca,
      value: usuario.id,
      expiresAt: new Date(agora.getTime() + HORAS_DO_LINK * 60 * 60 * 1000),
      createdAt: agora,
      updatedAt: agora,
    });
  // o link abre a página de senha nova da mesma versão em que a pessoa pediu
  const link = `${base.replace(/\/$/, "")}${rota(lingua, "redefinir")}?token=${encodeURIComponent(token)}`;
  await enviarEmail({ para: usuario.email, ...emailDeSenha(link, lingua) });
}

export class LinkInvalido extends Error {}

/** Troca a senha pelo link. Derruba as sessões abertas, para quem tinha a senha antiga sair. */
export async function redefinirSenha(token: string, senhaNova: string): Promise<void> {
  const marca = PREFIXO + createHash("sha256").update(token).digest("hex");
  const d = db();
  const achado = await d.query.verification.findFirst({
    where: and(eq(schema.verification.identifier, marca), gt(schema.verification.expiresAt, new Date())),
  });
  if (!achado) throw new LinkInvalido("This link has expired. Request a new one from the sign-in page.");
  const userId = achado.value;
  const hash = await hashPassword(senhaNova);
  const trocou = await d
    .update(schema.account)
    .set({ password: hash, updatedAt: new Date() })
    .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "credential")))
    .returning({ id: schema.account.id });
  if (trocou.length === 0) {
    const agora = new Date();
    await d.insert(schema.account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: hash,
      createdAt: agora,
      updatedAt: agora,
    });
  }
  await d.delete(schema.session).where(eq(schema.session.userId, userId));
  await d.delete(schema.verification).where(eq(schema.verification.id, achado.id));
}

/** Apaga a conta e tudo o que é dela no banco do SmartDayZ. O registro de cobrança fica sem dono. */
export async function apagarConta(userId: string): Promise<void> {
  const d = db();
  await d.delete(snapshot).where(eq(snapshot.userId, userId));
  await d.delete(schema.user).where(eq(schema.user.id, userId));
}
