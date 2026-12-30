/**
 * As duas versões do SmartDayZ: a de fora, em inglês, na raiz (smartdayz.com), e a do Brasil, em
 * português, em smartdayz.com/br. O código é um só; cada página e cada componente recebem a
 * `lingua` e escolhem o texto. A agenda (/app e /br/app) é um HTML à parte: a versão em português
 * sai de public/agenda.html pelo scripts/agenda-br.mjs.
 */

export type Lingua = "en" | "pt";

export const LINGUAS: Lingua[] = ["en", "pt"];

/** Os endereços de cada versão. A versão BR usa nomes em português, menos /br/login e /br/quiz. */
export const ROTAS = {
  en: {
    home: "/",
    quiz: "/quiz",
    login: "/login",
    cadastro: "/login?modo=cadastro",
    precos: "/pricing",
    estudos: "/science",
    termos: "/terms",
    privacidade: "/privacy",
    esqueci: "/forgot-password",
    redefinir: "/reset-password",
    app: "/app",
  },
  pt: {
    home: "/br",
    quiz: "/br/quiz",
    login: "/br/login",
    cadastro: "/br/login?modo=cadastro",
    precos: "/br/precos",
    estudos: "/br/estudos",
    termos: "/br/termos",
    privacidade: "/br/privacidade",
    esqueci: "/br/esqueci-a-senha",
    redefinir: "/br/nova-senha",
    app: "/br/app",
  },
} as const satisfies Record<Lingua, Record<string, string>>;

export type Rota = keyof (typeof ROTAS)["en"];

export function rota(lingua: Lingua, r: Rota): string {
  return ROTAS[lingua][r];
}

/** A versão de um caminho do site: tudo debaixo de /br é a do Brasil. */
export function linguaDoCaminho(caminho: string | null | undefined): Lingua {
  if (!caminho) return "en";
  return caminho === "/br" || caminho.startsWith("/br/") || caminho.startsWith("/br?") ? "pt" : "en";
}

/** Aceita só o que é uma das duas línguas (o que vem de fora, como o corpo de um pedido). */
export function linguaValida(v: unknown): Lingua {
  return v === "pt" ? "pt" : "en";
}

/** Para o <html lang> e o og:locale. */
export const IDIOMA_HTML: Record<Lingua, string> = { en: "en", pt: "pt-BR" };

/** Cabeçalho que o proxy (src/proxy.ts) põe nos pedidos de /br para o layout raiz saber a língua. */
export const CABECALHO_LINGUA = "x-smartdayz-lingua";
export const LOCALE_OG: Record<Lingua, string> = { en: "en_US", pt: "pt_BR" };

/**
 * A mesma página na outra versão, para o link de troca de idioma e o hreflang. Só as páginas que
 * existem nas duas; o resto leva para a home da outra versão.
 */
export function mesmaPaginaNaOutra(caminho: string): string {
  const de = linguaDoCaminho(caminho);
  const para: Lingua = de === "pt" ? "en" : "pt";
  const limpo = caminho.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  const chave = (Object.keys(ROTAS[de]) as Rota[]).find((k) => ROTAS[de][k].split("?")[0] === limpo);
  return chave ? ROTAS[para][chave].split("?")[0] : ROTAS[para].home;
}
