import Link from "next/link";
import { BotaoLink, Logo } from "./lp-ui";
import { ofereceOPro } from "@/lib/billing/oferta";
import { rota, type Lingua } from "@/lib/lingua";

/** Os textos da landing nas duas versões: a de fora (en) e a do Brasil, em /br (pt). */
const TEXTO = {
  en: {
    links: [
      { label: "Features", href: "#recursos" },
      { label: "Plans", href: "#planos" },
      { label: "FAQ", href: "#duvidas" },
    ],
    inicio: "SmartDayZ, home",
    entrar: "Sign in",
    comecarCurto: "Start",
    comecar: "Start organizing",
    selo: "Smart priority planner",
    titulo1: "Your day,",
    titulo2: "with",
    tituloDestaque: "direction",
    subtitulo:
      "Organize tasks, see what’s urgent and what’s important, and get AI suggestions to plan your routine. You always make the final call.",
    comoFunciona: "See how it works",
    gratis: "Free to start. No card needed.",
    altHero: "Person with a hand on their head in front of a laptop, overwhelmed",
    dicaIa: "AI tip",
    dicaSelo: "Do now · 3:00 PM",
    dicaTexto: "The proposal is due tomorrow. Should it go before the review with no deadline?",
    dicaNota: "It’s just a tip: nothing changes in your planner without you.",
    lema: "· Your day, with direction.",
    termos: "Terms of use",
    privacidade: "Privacy",
    precos: "Pricing",
    estudos: "The studies",
    outraVersao: { href: "/br", label: "Versão em português" },
    feitoPor: "Made by Wanessa Ribeiro",
    atualizado: "Last updated:",
  },
  pt: {
    links: [
      { label: "Recursos", href: "#recursos" },
      { label: "Planos", href: "#planos" },
      { label: "Dúvidas", href: "#duvidas" },
    ],
    inicio: "SmartDayZ, página inicial",
    entrar: "Entrar",
    comecarCurto: "Começar",
    comecar: "Começar a organizar",
    selo: "Agenda de prioridades inteligente",
    titulo1: "Seu dia,",
    titulo2: "com",
    tituloDestaque: "direção",
    subtitulo:
      "Organize tarefas, veja o que é urgente e o que é importante e receba sugestões de IA para planejar a rotina. A decisão final é sempre sua.",
    comoFunciona: "Ver como funciona",
    gratis: "O plano grátis não pede cartão.",
    altHero: "Pessoa com a mão na cabeça diante do notebook, sobrecarregada",
    dicaIa: "Dica da IA",
    dicaSelo: "Fazer agora · 15:00",
    dicaTexto: "A proposta vence amanhã. Vale fazer antes da revisão que não tem prazo?",
    dicaNota: "É só uma dica: nada muda na sua agenda sem você.",
    lema: "· Seu dia, com direção.",
    termos: "Termos de uso",
    privacidade: "Privacidade",
    precos: "Preços",
    estudos: "Os estudos",
    outraVersao: { href: "/", label: "English version" },
    feitoPor: "Feito por Wanessa Ribeiro",
    atualizado: "Última atualização:",
  },
} satisfies Record<Lingua, unknown>;

/** Em inglês sem a oferta do Pro (src/lib/billing/oferta.ts): a IA é do Pro, então ela também sai daqui. */
const SEM_OFERTA = {
  links: [
    { label: "Features", href: "#recursos" },
    { label: "What you get", href: "#planos" },
    { label: "FAQ", href: "#duvidas" },
  ],
  subtitulo:
    "Organize tasks, see what’s urgent and what’s important, and plan your day around your energy peak. You always make the final call.",
  gratis: "Free to use. No account needed.",
  dicaIa: "Example",
  dicaNota: "You decide: nothing changes in your planner without you.",
};

function textos(lingua: Lingua) {
  return ofereceOPro(lingua) ? TEXTO[lingua] : { ...TEXTO[lingua], ...SEM_OFERTA };
}

/** `base` quando a página não é a home, para as âncoras voltarem às seções da landing. */
export function SiteNav({ base = "", lingua = "en" }: { base?: string; lingua?: Lingua }) {
  const t = textos(lingua);
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-canvas/90 backdrop-blur">
      <nav className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href={rota(lingua, "home")}
          aria-label={t.inicio}
          className="rounded-md focus-visible:outline-2 focus-visible:outline-navy"
        >
          <Logo />
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {t.links.map((l) => (
            <a
              key={l.href}
              href={base + l.href}
              className="text-[15px] font-medium text-navy hover:text-orange-text"
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-1 sm:gap-3">
          <Link
            href={rota(lingua, "login")}
            className="rounded-[8px] px-3 py-2 text-sm font-medium text-body hover:bg-white hover:text-navy"
          >
            {t.entrar}
          </Link>
          <BotaoLink
            href={rota(lingua, "quiz")}
            medir
            className="!px-3.5 !py-2 !text-sm whitespace-nowrap"
          >
            <span className="sm:hidden">{t.comecarCurto}</span>
            <span className="hidden sm:inline">{t.comecar}</span>
          </BotaoLink>
        </div>
      </nav>
    </header>
  );
}

export function Hero({ lingua = "en" }: { lingua?: Lingua }) {
  const t = textos(lingua);
  return (
    <section className="bg-canvas">
      <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 items-center gap-12 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:pt-20 lg:pb-24">
        <div>
          <span className="inline-flex rounded-full border border-line bg-white px-3 py-1 text-[13px] font-medium text-navy">
            {t.selo}
          </span>
          <h1 className="mt-6 text-[48px] font-extrabold leading-[1.02] tracking-[-0.035em] text-navy sm:text-[64px] lg:text-[72px]">
            {t.titulo1}
            <br />
            {t.titulo2} <span className="text-orange">{t.tituloDestaque}</span>.
          </h1>
          <p className="mt-6 max-w-[38ch] text-lg leading-relaxed text-body sm:text-xl">
            {t.subtitulo}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <BotaoLink href={rota(lingua, "quiz")} medir>
              {t.comecar}
            </BotaoLink>
            <BotaoLink href="#como-funciona" variante="secundario">
              {t.comoFunciona}
            </BotaoLink>
          </div>
          <p className="mt-5 text-sm text-soft">{t.gratis}</p>
        </div>

        <div className="relative overflow-hidden rounded-[20px] bg-navy shadow-[0_30px_60px_-30px_rgba(11,26,64,0.55)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/lp/hero.jpg"
            alt={t.altHero}
            className="aspect-[4/5] w-full object-cover sm:aspect-[5/4] lg:aspect-[4/5]"
          />
          <div className="absolute inset-x-3 bottom-3 rounded-[14px] bg-navy p-4 text-white shadow-lg sm:inset-x-4 sm:bottom-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange">
                {t.dicaIa}
              </p>
              <span className="rounded-full bg-orange px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                {t.dicaSelo}
              </span>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed">{t.dicaTexto}</p>
            <p className="mt-3 text-[12px] text-white/65">{t.dicaNota}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ base = "", lingua = "en" }: { base?: string; lingua?: Lingua }) {
  const t = textos(lingua);
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Logo claro tamanho="h-6 w-6" />
          <span className="text-sm text-white/70">{t.lema}</span>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {t.links.map((l) => (
            <a
              key={l.href}
              href={base + l.href}
              className="text-white/85 hover:text-orange"
            >
              {l.label}
            </a>
          ))}
          <Link href={rota(lingua, "login")} className="text-white/85 hover:text-orange">
            {t.entrar}
          </Link>
          <Link href={rota(lingua, "precos")} className="text-white/85 hover:text-orange">
            {t.precos}
          </Link>
          <Link href={rota(lingua, "estudos")} className="text-white/85 hover:text-orange">
            {t.estudos}
          </Link>
          {lingua === "pt" ? (
            <Link href="/br/matriz-de-eisenhower" className="text-white/85 hover:text-orange">
              Matriz de Eisenhower
            </Link>
          ) : null}
          <Link href={rota(lingua, "termos")} className="text-white/85 hover:text-orange">
            {t.termos}
          </Link>
          <Link href={rota(lingua, "privacidade")} className="text-white/85 hover:text-orange">
            {t.privacidade}
          </Link>
          <Link
            href={t.outraVersao.href}
            hrefLang={lingua === "pt" ? "en" : "pt-BR"}
            className="text-white/85 hover:text-orange"
          >
            {t.outraVersao.label}
          </Link>
        </div>
        <p className="text-sm text-white/70">
          © {new Date().getFullYear()} SmartDayZ
        </p>
      </div>
      <p className="px-4 pb-6 text-center text-sm">
        <a href="https://www.instagram.com/wanessa.ribeiroo/" target="_blank" rel="noopener noreferrer" className="text-white/85 underline underline-offset-4 hover:text-orange">{t.feitoPor}</a>
      </p>
    </footer>
  );
}

/** Casca das páginas legais (termos, privacidade): nav, texto corrido e rodapé. */
export function PaginaLegal({
  titulo,
  atualizado,
  lingua = "en",
  children,
}: {
  titulo: string;
  atualizado: string;
  lingua?: Lingua;
  children: React.ReactNode;
}) {
  const t = textos(lingua);
  const home = rota(lingua, "home");
  // as âncoras da nav voltam às seções da home desta versão
  const base = home === "/" ? "/" : home;
  return (
    <div className="font-display flex flex-1 flex-col bg-canvas text-navy">
      <SiteNav base={base} lingua={lingua} />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-[36px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[44px]">
          {titulo}
        </h1>
        <p className="mt-3 text-sm text-soft">
          {t.atualizado} {atualizado}
        </p>
        <div className="mt-10 flex flex-col gap-8 text-[16px] leading-relaxed text-body [&_a]:font-medium [&_a]:text-navy [&_a]:underline [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-navy [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </main>
      <SiteFooter base={base} lingua={lingua} />
    </div>
  );
}
