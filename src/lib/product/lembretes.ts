/**
 * Lembrete na hora: o que o servidor aceita do aparelho. Contas sem banco e sem rede, e sem import
 * de "@/": os testes (scripts/testes/lembretes.test.mjs) carregam este arquivo direto no node.
 */

/** Até onde vai a lista que o aparelho manda. Abrir a agenda renova. */
export const DIAS_A_FRENTE = 30;
export const MAXIMO_DE_LEMBRETES = 400;
/** 400 lembretes com título e texto dão perto de 100 KB. */
export const CORPO_MAXIMO = 160 * 1024;

export type Assinatura = { endpoint: string; keys: { p256dh: string; auth: string } };
export type Item = { id: string; em: number; titulo: string | null; corpo: string | null };

/**
 * Os serviços de aviso dos navegadores. O servidor manda um pedido para o endereço que o aparelho
 * informou, então só valem estes: sem a lista, daria para apontar o servidor para qualquer lugar.
 */
const SERVICOS = [
  "fcm.googleapis.com", // Chrome, Edge no Android, Samsung, Opera, Brave
  "jmt17.google.com", // Chrome (endereço novo do mesmo serviço)
  ".push.services.mozilla.com", // Firefox
  ".push.apple.com", // Safari e app na tela inicial do iPhone
  ".notify.windows.com", // Edge no Windows
];

export function enderecoDeAviso(endpoint: unknown, hostDeTeste = ""): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 2048) return false;
  let u: URL;
  try {
    u = new URL(endpoint);
  } catch {
    return false;
  }
  if (hostDeTeste && u.host === hostDeTeste) return true; // o serviço falso do teste de ponta a ponta
  if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
  return SERVICOS.some((s) => (s.startsWith(".") ? u.hostname.endsWith(s) : u.hostname === s));
}

const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export function lerAssinatura(x: unknown, hostDeTeste = ""): Assinatura | null {
  const a = x as Partial<Assinatura> | null;
  if (!a || typeof a !== "object" || !enderecoDeAviso(a.endpoint, hostDeTeste)) return null;
  const { p256dh, auth } = a.keys ?? {};
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  // chave P-256 sem compressão (65 bytes) e segredo de 16 bytes
  if (!BASE64URL.test(p256dh) || Buffer.from(p256dh, "base64url").length !== 65) return null;
  if (!BASE64URL.test(auth) || Buffer.from(auth, "base64url").length !== 16) return null;
  return { endpoint: a.endpoint, keys: { p256dh, auth } };
}

const texto = (x: unknown, maximo: number) =>
  typeof x === "string" && x.trim() ? x.trim().slice(0, maximo) : null;

/**
 * A lista que vale: só o que ainda vai acontecer, dentro do prazo e sem repetir. Sem `comTexto`
 * (aparelho sem Pro), o título e o texto são jogados fora mesmo que venham no pedido.
 */
export function lerLista(x: unknown, agora: number, comTexto: boolean): Item[] | null {
  if (!Array.isArray(x)) return null;
  const limite = agora + (DIAS_A_FRENTE + 1) * 86_400_000;
  const vistos = new Set<string>();
  const lista: Item[] = [];
  for (const bruto of x) {
    const i = bruto as { id?: unknown; em?: unknown; titulo?: unknown; corpo?: unknown } | null;
    if (!i || typeof i.id !== "string" || !i.id || i.id.length > 80) continue;
    if (typeof i.em !== "number" || !Number.isFinite(i.em) || i.em <= agora || i.em > limite) continue;
    const chave = `${i.id}@${i.em}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    lista.push({
      id: i.id,
      em: Math.floor(i.em),
      titulo: comTexto ? texto(i.titulo, 140) : null,
      corpo: comTexto ? texto(i.corpo, 200) : null,
    });
  }
  return lista.sort((a, b) => a.em - b.em).slice(0, MAXIMO_DE_LEMBRETES);
}
