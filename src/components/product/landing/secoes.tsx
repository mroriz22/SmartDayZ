import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { BotaoLink, Check, Eyebrow, Logo, SectionTitle } from "./lp-ui";
import { rota, type Lingua } from "@/lib/lingua";
import { PRECO_PRO_BR } from "@/lib/billing/preco-br";

/* ───────── Recursos ───────── */

const ICONES = {
  agenda: (
    <>
      <rect x="3.5" y="4.5" width="13" height="12" rx="2" />
      <path d="M3.5 8.5h13M7 3v3M13 3v3" />
    </>
  ),
  matriz: (
    <>
      <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.2" />
      <rect x="11" y="3.5" width="5.5" height="5.5" rx="1.2" />
      <rect x="3.5" y="11" width="5.5" height="5.5" rx="1.2" />
      <rect x="11" y="11" width="5.5" height="5.5" rx="1.2" />
    </>
  ),
  ia: <path d="M8.5 3.5 10 8l4.5 1.5L10 11l-1.5 4.5L7 11 2.5 9.5 7 8zM15 3v3M13.5 4.5h3" />,
};

type Recurso = { icone: keyof typeof ICONES; titulo: string; texto: string };

const RECURSOS_PT: Recurso[] = [
  {
    icone: "agenda",
    titulo: "Agenda",
    texto:
      "Compromissos e tarefas no mesmo dia, respeitando o tempo que você realmente tem e protegendo seu pico de energia.",
  },
  {
    icone: "matriz",
    titulo: "Prioridades",
    texto:
      "Matriz de Eisenhower com rótulos que se entendem: Fazer agora, Planejar, Delegar ou negociar, Reavaliar. No celular vira uma coluna só, sem quadrantes espremidos.",
  },
  {
    icone: "ia",
    titulo: "Sugestões de IA",
    texto:
      "No Pro, a IA escreve a resposta da tarefa travada e deixa uma dica lendo o seu dia. Ela não mexe na agenda: a decisão continua com você.",
  },
];

const RECURSOS: Recurso[] = [
  {
    icone: "agenda",
    titulo: "Planner",
    texto:
      "Appointments and tasks for the same day, respecting the time you really have and protecting your energy peak.",
  },
  {
    icone: "matriz",
    titulo: "Priorities",
    texto:
      "An Eisenhower matrix with clear labels: Do now, Plan, Delegate or negotiate, Reassess. On your phone it becomes a single column, with no cramped quadrants.",
  },
  {
    icone: "ia",
    titulo: "AI suggestions",
    texto:
      "On Pro, the AI drafts a reply for a stuck task and leaves a tip based on your day. It never touches your planner: you keep the final say.",
  },
];

export function Recursos({ lingua = "en" }: { lingua?: Lingua }) {
  const pt = lingua === "pt";
  const recursos = pt ? RECURSOS_PT : RECURSOS;
  return (
    <section id="recursos" className="scroll-mt-16 border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>{pt ? "Recursos" : "Features"}</Eyebrow>
        <SectionTitle>
          {pt
            ? "Três partes, uma rotina: registrar, decidir, organizar."
            : "Three parts, one routine: capture, decide, organize."}
        </SectionTitle>
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          {recursos.map((r) => (
            <article key={r.titulo} className="rounded-[16px] border border-line bg-white p-6 sm:p-7">
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-canvas text-navy">
                <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {ICONES[r.icone]}
                </svg>
              </span>
              <h3 className="mt-5 text-xl font-bold text-navy">{r.titulo}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-body">{r.texto}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────── Planos ───────── */

const GRATUITO = [
  "Daily planner and tasks",
  "Full Eisenhower matrix",
  "1 planner (Personal, Work, or Main Goal)",
  "30-day history",
];

const GRATUITO_PT = [
  "Agenda e tarefas do dia",
  "Matriz de Eisenhower completa",
  "1 agenda (Pessoal, Trabalho ou Meta Principal)",
  "Histórico dos últimos 30 dias",
];

const PRO_PT = [
  "Tudo do Gratuito",
  "Várias agendas, cada uma com seus compromissos e sua matriz",
  "Histórico ilimitado",
  "Relatório do pico de energia: dia, semana e 30 dias",
  "Exportar a agenda (.ics e PDF)",
  "IA na tarefa travada e sincronia entre aparelhos",
];

/** Preço do Pro na versão BR. A de fora mostra o preço só quando a cobrança em dólar abrir. */
export { PRECO_PRO_BR };

const PRO = [
  "Everything in Free",
  "Multiple planners, each with its own schedule and matrix",
  "Unlimited history",
  "Energy peak report: day, week, and 30 days",
  "Export your planner (.ics and PDF)",
  "AI help on stuck tasks and sync across devices",
];

export function Planos({ trialDias, lingua = "en" }: { trialDias: number; lingua?: Lingua }) {
  if (lingua === "pt") return <PlanosPt trialDias={trialDias} />;
  return (
    <section id="planos" className="scroll-mt-16 border-t border-line bg-white">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>Plans</Eyebrow>
        <SectionTitle>Start free. The full matrix is included.</SectionTitle>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-body">
          {trialDias > 0
            ? `Pro starts with ${trialDias} days free. You add a card to start, we email you before the first charge, and you can cancel anytime from your account.`
            : "Monthly subscription. Cancel anytime from your account, with no hidden renewals."}
        </p>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-[16px] border border-line bg-canvas p-6 sm:p-8">
            <p className="font-semibold text-body">SmartDayZ Free</p>
            <p className="mt-4 text-[44px] font-extrabold leading-none tracking-[-0.03em] text-navy">Free</p>
            <p className="mt-3 text-sm text-soft">to get started with organizing</p>
            <ul className="mt-6 flex flex-col gap-2.5">
              {GRATUITO.map((i) => (
                <li key={i} className="flex gap-2.5 text-[15px] text-navy">
                  <Check />
                  {i}
                </li>
              ))}
            </ul>
            <BotaoLink href="/quiz" variante="secundario" className="mt-8 w-full" medir>
              Start for free
            </BotaoLink>
          </div>

          <div className="flex flex-col rounded-[16px] bg-navy p-6 text-white sm:p-8">
            <p className="font-semibold text-orange">SmartDayZ Pro</p>
            <p className="mt-4 text-[44px] font-extrabold leading-none tracking-[-0.03em]">
              {trialDias > 0 ? `${trialDias} days free` : "Monthly"}
            </p>
            <p className="mt-3 text-sm text-white/70">
              {trialDias > 0 ? "Card required · then billed monthly · cancel anytime" : "Billed monthly · cancel anytime"}
            </p>
            <ul className="mt-6 flex flex-col gap-2.5">
              {PRO.map((i) => (
                <li key={i} className="flex gap-2.5 text-[15px]">
                  <Check />
                  {i}
                </li>
              ))}
            </ul>
            <BotaoLink href="/login?modo=cadastro&plano=pro" className="mt-8 w-full" medir>
              {trialDias > 0 ? "Start free trial" : "Get Pro"}
            </BotaoLink>
          </div>
        </div>
      </div>
    </section>
  );
}

function PlanosPt({ trialDias }: { trialDias: number }) {
  return (
    <section id="planos" className="scroll-mt-16 border-t border-line bg-white">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>Planos</Eyebrow>
        <SectionTitle>Comece grátis. A matriz inteira já está incluída.</SectionTitle>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-body">
          {trialDias > 0
            ? `O Pro começa com ${trialDias} dias grátis. Você cadastra o cartão para começar, avisamos por e-mail antes da primeira cobrança e você cancela quando quiser, na sua conta.`
            : "Assinatura mensal no cartão. Cancele quando quiser, na sua conta, sem renovação escondida."}
        </p>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-[16px] border border-line bg-canvas p-6 sm:p-8">
            <p className="font-semibold text-body">SmartDayZ Gratuito</p>
            <p className="mt-4 text-[44px] font-extrabold leading-none tracking-[-0.03em] text-navy">Grátis</p>
            <p className="mt-3 text-sm text-soft">para começar a se organizar</p>
            <ul className="mt-6 flex flex-col gap-2.5">
              {GRATUITO_PT.map((i) => (
                <li key={i} className="flex gap-2.5 text-[15px] text-navy">
                  <Check />
                  {i}
                </li>
              ))}
            </ul>
            <BotaoLink href={rota("pt", "quiz")} variante="secundario" className="mt-8 w-full" medir>
              Começar grátis
            </BotaoLink>
          </div>

          <div className="flex flex-col rounded-[16px] bg-navy p-6 text-white sm:p-8">
            <p className="font-semibold text-orange">SmartDayZ Pro</p>
            <p className="mt-4 flex items-baseline gap-1">
              <span className="text-[44px] font-extrabold leading-none tracking-[-0.03em]">{PRECO_PRO_BR}</span>
              <span className="text-sm text-white/70">/mês</span>
            </p>
            <p className="mt-3 text-sm text-white/70">
              {trialDias > 0 ? `${trialDias} dias grátis · pede o cartão · ` : ""}cobrança mensal · cancele quando quiser
            </p>
            <ul className="mt-6 flex flex-col gap-2.5">
              {PRO_PT.map((i) => (
                <li key={i} className="flex gap-2.5 text-[15px]">
                  <Check />
                  {i}
                </li>
              ))}
            </ul>
            <BotaoLink href={`${rota("pt", "cadastro")}&plano=pro`} className="mt-8 w-full" medir>
              {trialDias > 0 ? "Começar o teste grátis" : "Assinar o Pro"}
            </BotaoLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── Dúvidas ───────── */

const DUVIDAS = [
  {
    p: "I already use a calendar. Why another app?",
    r: "SmartDayZ doesn't replace where you write things down. It connects what you note to the decision of what to do first. The planner shows when; the matrix shows what deserves attention; the suggestion shows how to fit it into your day.",
  },
  {
    p: "Does the AI decide for me?",
    r: "No. On Pro, the AI drafts a reply for a stuck task when you ask, and leaves a tip in your period report. It never moves anything in your planner: you decide what gets added, removed, or moved.",
  },
  {
    p: "What is an energy peak?",
    r: "It's the window in your day when you perform best, and SmartDayZ saves that time for what matters most. It comes from your answers at the start: when you do your best work, and when your day starts and ends, even if it runs past midnight. The planner highlights that window, points out when something important falls outside it, and you can change the time in your profile anytime.",
  },
  {
    p: "What happens if my day changes?",
    r: "Drag the task to another quadrant or change its time, and the matrix adjusts. A task due within two days counts as urgent on its own.",
  },
  {
    p: "How does canceling Pro work?",
    r: "Pro is a monthly subscription that starts with a 7-day free trial. You add a card to start it, nothing is charged during the trial, and we email you before the first charge. Cancel anytime, right from your account: cancel during the trial and you pay nothing. Your planner keeps working on the free plan.",
  },
];

const DUVIDAS_PT = [
  {
    p: "Já tenho uma agenda. Por que mais um app?",
    r: "O SmartDayZ não substitui onde você anota. Ele liga o que você anota à decisão do que fazer primeiro. A agenda mostra quando; a matriz mostra o que merece atenção; a sugestão mostra como encaixar no dia.",
  },
  {
    p: "A IA decide por mim?",
    r: "Não. No Pro, a IA escreve a resposta de uma tarefa travada quando você pede e deixa uma dica no relatório do período. Ela não move nada na sua agenda: o que entra, sai ou muda de horário é você quem decide.",
  },
  {
    p: "O que é o pico de energia?",
    r: "É a janela do dia em que você rende mais, e o SmartDayZ reserva esse horário para o que é importante. Ela sai das suas respostas no começo: quando você rende melhor e a que horas seu dia começa e termina, mesmo que passe da meia-noite. A agenda destaca esse intervalo, avisa quando algo importante ficou fora dele, e você muda o horário no seu perfil quando quiser.",
  },
  {
    p: "O que acontece se meu dia mudar?",
    r: "Você arrasta a tarefa para outro quadrante ou muda o horário, e a matriz se ajusta. Tarefa com prazo em até dois dias passa a contar como urgente sozinha.",
  },
  {
    p: "Como funciona o cancelamento do Pro?",
    r: `O Pro custa ${PRECO_PRO_BR} por mês no cartão e começa com 7 dias grátis. Você cadastra o cartão para começar, nada é cobrado no teste e avisamos por e-mail antes da primeira cobrança. Cancele quando quiser, direto na sua conta: cancelando no teste, você não paga nada. A agenda continua funcionando no plano gratuito.`,
  },
];

export function Duvidas({ lingua = "en" }: { lingua?: Lingua }) {
  const pt = lingua === "pt";
  const duvidas = pt ? DUVIDAS_PT : DUVIDAS;
  return (
    <section id="duvidas" className="scroll-mt-16 border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-[720px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>{pt ? "Dúvidas" : "FAQ"}</Eyebrow>
        <h2 className="mt-3 text-[32px] font-extrabold tracking-[-0.025em] text-navy sm:text-[36px]">
          {pt ? "Perguntas frequentes" : "Frequently asked questions"}
        </h2>
        <Accordion
          multiple
          hiddenUntilFound
          defaultValue={[duvidas[0].p]}
          className="mt-8 border-t border-line"
        >
          {duvidas.map((d) => (
            <AccordionItem key={d.p} value={d.p} className="group border-b border-line">
              <AccordionHeader>
                <AccordionTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-[17px] font-semibold text-navy hover:text-orange-text focus-visible:outline-2 focus-visible:outline-navy">
                  {d.p}
                  <span aria-hidden className="text-xl font-bold leading-none text-orange">
                    <span className="group-data-open:hidden">+</span>
                    <span className="hidden group-data-open:inline">−</span>
                  </span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <p className="pb-5 text-[15px] leading-relaxed text-body">{d.r}</p>
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

/* ───────── CTA final ───────── */

export function ChamadaFinal({ lingua = "en" }: { lingua?: Lingua }) {
  const pt = lingua === "pt";
  return (
    <section className="bg-canvas">
      <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-6 lg:pb-24">
        <div className="grid grid-cols-1 overflow-hidden rounded-[20px] bg-navy md:grid-cols-2">
          <div className="relative h-64 md:h-auto md:min-h-[420px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/lp/cta.jpg"
              alt={pt ? "Família rindo e brincando num campo" : "Family laughing and playing in a field"}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center p-8 text-white sm:p-10 lg:p-14">
            <Logo claro comNome={false} tamanho="h-10 w-10" />
            <h2 className="mt-6 text-[32px] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[36px]">
              {pt ? "O próximo passo começa com uma prioridade." : "The next step starts with one priority."}
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-white/75">
              {pt
                ? "Cadastre uma tarefa, marque se é urgente ou importante e veja seu dia tomar forma. Leva menos de dois minutos."
                : "Add a task, mark it urgent or important, and see your day take shape. It takes less than two minutes."}
            </p>
            <BotaoLink href={rota(lingua, "quiz")} className="mt-8 self-start" medir>
              {pt ? "Comece pela próxima tarefa" : "Start with your next task"}
            </BotaoLink>
          </div>
        </div>
      </div>
    </section>
  );
}
