import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { BotaoLink, Check, Eyebrow, Logo, SectionTitle } from "./lp-ui";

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

const RECURSOS: { icone: keyof typeof ICONES; titulo: string; texto: string }[] = [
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

export function Recursos() {
  return (
    <section id="recursos" className="scroll-mt-16 border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>Features</Eyebrow>
        <SectionTitle>Three parts, one routine: capture, decide, organize.</SectionTitle>
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          {RECURSOS.map((r) => (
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

const PRO = [
  "Everything in Free",
  "Multiple planners, each with its own schedule and matrix",
  "Unlimited history",
  "Energy peak report: day, week, and 30 days",
  "Export your planner (.ics and PDF)",
  "AI help on stuck tasks and sync across devices",
];

export function Planos({ trialDias }: { trialDias: number }) {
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

export function Duvidas() {
  return (
    <section id="duvidas" className="scroll-mt-16 border-t border-line bg-canvas">
      <div className="mx-auto w-full max-w-[720px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>FAQ</Eyebrow>
        <h2 className="mt-3 text-[32px] font-extrabold tracking-[-0.025em] text-navy sm:text-[36px]">
          Frequently asked questions
        </h2>
        <Accordion
          multiple
          hiddenUntilFound
          defaultValue={[DUVIDAS[0].p]}
          className="mt-8 border-t border-line"
        >
          {DUVIDAS.map((d) => (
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

export function ChamadaFinal() {
  return (
    <section className="bg-canvas">
      <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-6 lg:pb-24">
        <div className="grid grid-cols-1 overflow-hidden rounded-[20px] bg-navy md:grid-cols-2">
          <div className="relative h-64 md:h-auto md:min-h-[420px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/lp/cta.jpg"
              alt="Family laughing and playing in a field"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center p-8 text-white sm:p-10 lg:p-14">
            <Logo claro comNome={false} tamanho="h-10 w-10" />
            <h2 className="mt-6 text-[32px] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[36px]">
              The next step starts with one priority.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-white/75">
              Add a task, mark it urgent or important, and see your day take
              shape. It takes less than two minutes.
            </p>
            <BotaoLink href="/quiz" className="mt-8 self-start" medir>
              Start with your next task
            </BotaoLink>
          </div>
        </div>
      </div>
    </section>
  );
}
