"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { trackClient } from "@/factory/useAccess";
import { Check, Logo, botao } from "@/components/product/landing/lp-ui";
import {
  FAIXA,
  NAO_SEI,
  ORDEM_QUADRANTES,
  QUADRANTES,
  formatarHora,
  quadrante,
  rotuloPico,
  type RespostaDia,
} from "@/lib/product/matriz";
import {
  lerRespostas,
  montarDia,
  diaDoPerfil,
  picoDoPerfil,
  salvarRespostas,
  semearAgenda,
  type Contexto,
  type Janela,
  type RespostasOnboarding,
  type TarefaOnboarding,
} from "@/lib/product/onboarding";

/**
 * Onboarding de primeira entrada (/quiz) — design de 23/09/2026, 7 telas.
 * Textos em inglês; os ids gravados (janela, dia, contexto) continuam os de antes.
 * As escolhas ficam no aparelho e o dia montado vira a agenda de /app.
 * Desvios do design registrados em DESVIOS-LP-ONBOARDING.md.
 */

const TOTAL = 7;

/** Hora mostrada no formato US (3 PM); o valor gravado segue 0–23. */
const hh = formatarHora;

/** Nome de cada contexto na tela. O valor gravado no store da agenda continua o de NOME_CONTEXTO. */
const NOME_EXIBIDO: Record<Contexto, string> = {
  pessoal: "Personal",
  trabalho: "Work",
  meta: "Main Goal",
};

/** "09:00" (horário gravado no dia) para "9 AM". */
const horaExibida = (hhmm: string) => hh(Number(hhmm.split(":")[0]));

const JANELAS: { id: Janela; nome: string; horas: string }[] = [
  { id: "manha", nome: "Morning", horas: `${hh(FAIXA.manha.de)}–${hh(FAIXA.manha.ate)}` },
  { id: "tarde", nome: "Afternoon", horas: `${hh(FAIXA.tarde.de)}–${hh(FAIXA.tarde.ate)}` },
  { id: "tarde-noite", nome: "Evening", horas: `${hh(FAIXA["tarde-noite"].de)}–${hh(FAIXA["tarde-noite"].ate)}` },
  { id: "madrugada", nome: "Late night", horas: `${hh(FAIXA.madrugada.de)}–${hh(FAIXA.madrugada.ate)}` },
  { id: NAO_SEI, nome: "Not sure", horas: "The planner uses your day to find your peak" },
];
const seletor =
  "w-full rounded-[10px] border-[1.5px] border-line bg-white px-3 py-2.5 text-[15px] font-semibold text-navy outline-none focus:border-orange";

const HORAS_DO_DIA = Array.from({ length: 24 }, (_, h) => h);

const RENDE: Record<Exclude<Janela, typeof NAO_SEI>, string> = {
  manha: "in the morning",
  tarde: "in the afternoon",
  "tarde-noite": "from late afternoon into the evening",
  madrugada: "in the early hours",
};

/** Por que o pico ficou onde ficou, com as palavras das respostas. */
function motivoDoPico(janela: Janela | null, dia: RespostaDia | null) {
  const partes = [
    dia && dia !== NAO_SEI ? `your day runs from ${hh(dia.comeca)} to ${hh(dia.termina)}` : "",
    janela && janela !== NAO_SEI ? `you do your best work ${RENDE[janela]}` : "",
  ].filter(Boolean);
  if (!partes.length) return "Without your answers, the planner starts with this time. You can change your peak in your profile anytime.";
  return `Since ${partes.join(" and ")}, this is where the planner keeps what matters most. You can change it in your profile.`;
}

const CONTEXTOS: { id: Contexto; sigla: string; texto: string }[] = [
  { id: "pessoal", sigla: "P", texto: "Home, health, study, and your own appointments." },
  { id: "trabalho", sigla: "T", texto: "Deliverables, meetings, and client requests." },
  { id: "meta", sigla: "M", texto: "One specific goal with its own deadline." },
];

const EXEMPLO_DIA: TarefaOnboarding[] = [
  { titulo: "Send proposal to client", urgente: true, importante: true },
  { titulo: "Study for certification", urgente: false, importante: true },
];

const MOTIVO: Record<string, string> = {
  q1: "Urgent and important — early in your peak.",
  q2: "Important, no deadline — protected inside your peak, before it turns urgent.",
  q3: "Urgent but not very important — outside your peak. You can delegate it.",
  q4: "Neither urgent nor important — outside your peak. Reassess whether it needs to be here.",
};

const vazio: RespostasOnboarding = { nome: "", email: "", janela: null, dia: null, contexto: null, tarefas: [] };

function Escolha({
  selecionado,
  aoEscolher,
  children,
}: {
  selecionado: boolean;
  aoEscolher: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selecionado}
      onClick={aoEscolher}
      className={`flex w-full items-center gap-3 rounded-[12px] border-[1.5px] px-4 py-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
        selecionado ? "border-orange bg-orange-soft" : "border-line bg-white hover:border-navy/30"
      }`}
    >
      {children}
    </button>
  );
}

function Marca({
  rotulo,
  ligado,
  aoTrocar,
}: {
  rotulo: string;
  ligado: boolean;
  aoTrocar: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ligado}
      onClick={aoTrocar}
      className={`flex-1 rounded-[10px] border-[1.5px] px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
        ligado ? "border-orange bg-white text-navy" : "border-line bg-white text-soft hover:border-navy/30"
      }`}
    >
      {rotulo}: {ligado ? "yes" : "no"}
    </button>
  );
}

function Cabeca({ passo, titulo, texto }: { passo: string; titulo: string; texto: React.ReactNode }) {
  return (
    <>
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-orange-text">{passo}</p>
      <h1 className="mt-2 text-[28px] font-extrabold leading-[1.12] tracking-[-0.025em] text-navy">{titulo}</h1>
      <p className="mt-2.5 text-[16px] leading-relaxed text-body">{texto}</p>
    </>
  );
}

export function OnboardingFlow({ trialDias }: { trialDias: number }) {
  const [tela, setTela] = useState(1);
  const [r, setR] = useState<RespostasOnboarding>(vazio);
  const [erroEmail, setErroEmail] = useState("");
  // passo 4 (exemplo) e passo 5 (rascunho da tarefa)
  const [exUrg, setExUrg] = useState(false);
  const [exImp, setExImp] = useState(true);
  const [rascunho, setRascunho] = useState({ titulo: "", urgente: true, importante: true });
  const id = useId();

  // retoma de onde parou, se a pessoa voltar
  // (depois da hidratação: localStorage só existe no navegador)
  useEffect(() => {
    const t = setTimeout(() => {
      const salvo = lerRespostas();
      if (salvo) setR((atual) => ({ ...atual, ...salvo, tarefas: salvo.tarefas ?? [] }));
      if (salvo?.dia && salvo.dia !== NAO_SEI) setDiaRasc(salvo.dia);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const pico = picoDoPerfil(r);

  // o dia só vale com as duas horas escolhidas; até lá fica no rascunho
  const [diaRasc, setDiaRasc] = useState<{ comeca: number | null; termina: number | null }>({
    comeca: null,
    termina: null,
  });
  function escolherDia(parcial: { comeca?: number; termina?: number }) {
    const novo = { ...diaRasc, ...parcial };
    setDiaRasc(novo);
    atualizar({
      dia: novo.comeca !== null && novo.termina !== null ? { comeca: novo.comeca, termina: novo.termina } : null,
    });
  }

  function atualizar(parcial: Partial<RespostasOnboarding>) {
    setR((atual) => {
      const novo = { ...atual, ...parcial };
      salvarRespostas(novo);
      return novo;
    });
  }

  function avancar() {
    if (tela === 1 && r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) {
      setErroEmail("Check the email address, or leave it blank for now.");
      return;
    }
    setErroEmail("");
    setTela((t) => Math.min(TOTAL, t + 1));
  }

  function adicionarTarefa() {
    const titulo = rascunho.titulo.trim();
    if (!titulo || r.tarefas.length >= 3) return;
    atualizar({ tarefas: [...r.tarefas, { ...rascunho, titulo }] });
    setRascunho({ titulo: "", urgente: true, importante: true });
  }

  function concluir(plano: "gratuito" | "pro") {
    setTela(TOTAL + 1);
    salvarRespostas({ ...r, concluidoEm: new Date().toISOString() });
    const semeou = semearAgenda(r.contexto, r.tarefas, pico, diaDoPerfil(r));
    void trackClient("onboarding_concluido", {
      plano,
      janela: r.janela,
      dia: r.dia && r.dia !== NAO_SEI ? `${r.dia.comeca}-${r.dia.termina}` : r.dia,
      pico: rotuloPico(pico),
      contexto: r.contexto,
      tarefas: r.tarefas.length,
      agenda_criada: semeou,
    });
    const utm = "utm_source=quiz&utm_medium=onboarding&utm_campaign=lancamento_set2026";
    // Pro: cadastro e depois a agenda abre a oferta do teste (o cartão é pedido no Checkout).
    window.location.href = plano === "pro" ? `/login?modo=cadastro&plano=pro&${utm}` : "/app";
  }

  const perfilRespondido = !!(r.janela || r.dia);
  // o pico precisa das duas respostas ("Não sei" conta) antes de seguir
  const faltaPerfil = tela === 2 && (!r.janela || !r.dia);
  const dia = montarDia(r.tarefas.length ? r.tarefas : EXEMPLO_DIA, pico);
  const primeiraNoPico = dia.find((t) => t.hora);
  const alvoRascunho = quadrante(rascunho.urgente, rascunho.importante);
  const alvoExemplo = quadrante(exUrg, exImp);

  return (
    <main className="font-display flex flex-1 justify-center bg-canvas px-3 py-4 text-navy sm:px-6 sm:py-10">
      <div className="flex w-full max-w-[486px] flex-col rounded-[18px] bg-white p-5 shadow-[0_20px_50px_-24px_rgba(11,26,64,0.3)] sm:min-h-[760px] sm:p-6">
        {/* topo */}
        <div className="grid grid-cols-3 items-center">
          <Link href="/" aria-label="Back to home" className="justify-self-start rounded-md focus-visible:outline-2 focus-visible:outline-navy">
            <Logo tamanho="h-6 w-6" />
          </Link>
          <p className="justify-self-center text-sm text-body" aria-live="polite">
            {tela <= TOTAL ? `${tela} / ${TOTAL}` : ""}
          </p>
          {tela < TOTAL && tela !== 2 ? (
            <button
              type="button"
              onClick={() => setTela(tela + 1)}
              className="justify-self-end rounded-md px-2 py-1 text-sm text-body hover:bg-canvas hover:text-navy"
            >
              Skip
            </button>
          ) : (
            <span />
          )}
        </div>
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full rounded-full bg-orange transition-[width] duration-300"
            style={{ width: `${(Math.min(tela, TOTAL + 1) - 1) * (100 / TOTAL)}%` }}
          />
        </div>

        <div className="mt-7 flex flex-1 flex-col">
          {tela === 1 ? (
            <section>
              <Logo comNome={false} tamanho="h-12 w-12" />
              <h1 className="mt-6 text-[30px] font-extrabold leading-[1.12] tracking-[-0.025em] text-navy">
                Your day, with direction.
              </h1>
              <p className="mt-2.5 text-[16px] leading-relaxed text-body">
                Four short steps and your first day is set up. Only the first step is required: it finds your peak.
              </p>
              <label htmlFor={`${id}-nome`} className="mt-6 block text-[13px] font-medium text-navy">
                What should we call you?
              </label>
              <input
                id={`${id}-nome`}
                value={r.nome}
                onChange={(e) => atualizar({ nome: e.target.value })}
                placeholder="Your name"
                autoComplete="name"
                className="mt-1.5 w-full rounded-[10px] border border-line px-3 py-2.5 text-[15px] shadow-[inset_0_1px_2px_rgba(11,26,64,0.06)] outline-none focus:border-orange"
              />
              <label htmlFor={`${id}-email`} className="mt-4 block text-[13px] font-medium text-navy">
                E-mail
              </label>
              <input
                id={`${id}-email`}
                type="email"
                value={r.email}
                onChange={(e) => atualizar({ email: e.target.value })}
                placeholder="you@example.com"
                autoComplete="email"
                aria-invalid={!!erroEmail}
                aria-describedby={`${id}-email-ajuda`}
                className="mt-1.5 w-full rounded-[10px] border border-line px-3 py-2.5 text-[15px] shadow-[inset_0_1px_2px_rgba(11,26,64,0.06)] outline-none focus:border-orange"
              />
              <p id={`${id}-email-ajuda`} className={`mt-2 text-[12px] ${erroEmail ? "text-orange-text" : "text-body"}`}>
                {erroEmail || "We only use it to save your planner and let you pick up where you left off. No newsletters unless you ask."}
              </p>
            </section>
          ) : null}

          {tela === 2 ? (
            <section>
              <Cabeca
                passo="Step 1 of 4"
                titulo="When do you do your best work?"
                texto="With these two answers, the planner finds your energy peak: the time it protects for what matters most. Not sure? Choose “Not sure”."
              />
              <div role="radiogroup" aria-label="When do you do your best work" className="mt-6 flex flex-col gap-2.5">
                {JANELAS.map((j) => (
                  <Escolha key={j.id} selecionado={r.janela === j.id} aoEscolher={() => atualizar({ janela: j.id })}>
                    <span className="flex-1">
                      <span className="block font-semibold text-navy">{j.nome}</span>
                      <span className="block text-[13px] text-body">{j.horas}</span>
                    </span>
                  </Escolha>
                ))}
              </div>
              <p className="mt-6 text-[15px] font-semibold text-navy">And what are your day’s hours?</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[13px] font-medium text-navy">
                  My day starts at
                  <select
                    value={diaRasc.comeca ?? ""}
                    onChange={(e) => escolherDia({ comeca: Number(e.target.value) })}
                    className={seletor}
                  >
                    <option value="" disabled>
                      --
                    </option>
                    {HORAS_DO_DIA.map((h) => (
                      <option key={h} value={h}>
                        {hh(h)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-medium text-navy">
                  and ends at
                  <select
                    value={diaRasc.termina ?? ""}
                    onChange={(e) => escolherDia({ termina: Number(e.target.value) })}
                    className={seletor}
                  >
                    <option value="" disabled>
                      --
                    </option>
                    {HORAS_DO_DIA.map((h) => (
                      <option key={h} value={h}>
                        {hh(h)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="mt-1.5 text-[12px] text-body">
                {diaRasc.comeca !== null && diaRasc.termina !== null && diaRasc.termina <= diaRasc.comeca
                  ? `Ends at ${hh(diaRasc.termina)} the next day.`
                  : "It can run past midnight: for example, start at 12 PM and end at 3 AM."}
              </p>
              <button
                type="button"
                role="radio"
                aria-checked={r.dia === NAO_SEI}
                onClick={() => {
                  setDiaRasc({ comeca: null, termina: null });
                  atualizar({ dia: NAO_SEI });
                }}
                className={`mt-2.5 w-full rounded-[10px] border-[1.5px] px-3 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
                  r.dia === NAO_SEI ? "border-orange bg-orange-soft text-navy" : "border-line bg-white text-navy hover:border-navy/30"
                }`}
              >
                Not sure
              </button>
              <div className="mt-5 rounded-[12px] bg-navy px-4 py-3.5 text-white" aria-live="polite">
                {perfilRespondido ? (
                  <>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-orange">Your peak</p>
                    <p className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em]">{rotuloPico(pico)}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-white/75">{motivoDoPico(r.janela, r.dia)}</p>
                  </>
                ) : (
                  <p className="text-[13px] leading-relaxed text-white/75">Answer both questions and your peak will appear here.</p>
                )}
              </div>
            </section>
          ) : null}

          {tela === 3 ? (
            <section>
              <Cabeca
                passo="Step 2 of 4"
                titulo="Which planner do you want to set up first?"
                texto="Each planner has its own schedule and matrix. You start with one; Pro lets you have several."
              />
              <div role="radiogroup" aria-label="Planner" className="mt-6 flex flex-col gap-2.5">
                {CONTEXTOS.map((c) => (
                  <Escolha key={c.id} selecionado={r.contexto === c.id} aoEscolher={() => atualizar({ contexto: c.id })}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-navy text-sm font-bold text-white">
                      {c.sigla}
                    </span>
                    <span>
                      <span className="block font-semibold text-navy">{NOME_EXIBIDO[c.id]}</span>
                      <span className="block text-[13px] text-body">{c.texto}</span>
                    </span>
                  </Escolha>
                ))}
              </div>
            </section>
          ) : null}

          {tela === 4 ? (
            <section>
              <Cabeca
                passo="Before step 3"
                titulo="Urgent and important are different questions."
                texto="Urgent means there's a deadline or someone is waiting. Important means it changes something that matters to you. Try it on this example:"
              />
              <div className="mt-6 rounded-[12px] border border-line bg-canvas p-4">
                <p className="font-semibold text-navy">Study for next month’s exam</p>
                <div className="mt-3 flex gap-2">
                  <Marca rotulo="Urgent" ligado={exUrg} aoTrocar={() => setExUrg(!exUrg)} />
                  <Marca rotulo="Important" ligado={exImp} aoTrocar={() => setExImp(!exImp)} />
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm text-body" aria-live="polite">
                  Goes to:
                  <span className="rounded-full bg-orange px-3 py-1 text-[13px] font-semibold text-navy">
                    {QUADRANTES[alvoExemplo].nome}
                  </span>
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-body">
                  {alvoExemplo === "q2"
                    ? "There's still a month to go, but the exam matters. Planning blocks time before it turns urgent."
                    : alvoExemplo === "q1"
                      ? "If the exam were tomorrow, it would go here: do it now, ideally in your peak."
                      : alvoExemplo === "q3"
                        ? "With a deadline but little importance, you can hand it off or negotiate."
                        : "No deadline and not important, so it comes off today's list."}
                </p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {ORDEM_QUADRANTES.map((q) => (
                  <div
                    key={q}
                    className={`rounded-[10px] border px-3 py-2.5 ${q === alvoExemplo ? "border-orange bg-orange-soft" : "border-line"}`}
                  >
                    <p className="text-sm font-semibold text-navy">{QUADRANTES[q].nome}</p>
                    <p className="text-[12px] text-body">{QUADRANTES[q].regra.toLowerCase()}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {tela === 5 ? (
            <section>
              <Cabeca
                passo="Step 3 of 4"
                titulo="Which task do you want to sort out first?"
                texto="Add up to three and mark them urgent or important. The matrix does the rest."
              />
              <form
                className="mt-6 rounded-[12px] border border-line bg-canvas p-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  adicionarTarefa();
                }}
              >
                <input
                  aria-label="Task"
                  value={rascunho.titulo}
                  onChange={(e) => setRascunho({ ...rascunho, titulo: e.target.value })}
                  placeholder="e.g. Send proposal to client"
                  maxLength={120}
                  disabled={r.tarefas.length >= 3}
                  className="w-full rounded-[10px] border border-line bg-white px-3 py-2.5 text-[15px] outline-none focus:border-orange disabled:opacity-60"
                />
                <div className="mt-2.5 flex gap-2">
                  <Marca rotulo="Urgent" ligado={rascunho.urgente} aoTrocar={() => setRascunho({ ...rascunho, urgente: !rascunho.urgente })} />
                  <Marca rotulo="Important" ligado={rascunho.importante} aoTrocar={() => setRascunho({ ...rascunho, importante: !rascunho.importante })} />
                </div>
                <button
                  type="submit"
                  disabled={!rascunho.titulo.trim() || r.tarefas.length >= 3}
                  className={`${botao.escuro} mt-2.5 w-full disabled:cursor-not-allowed disabled:bg-soft/70`}
                >
                  {r.tarefas.length >= 3 ? "Three-task limit reached" : `Add as “${QUADRANTES[alvoRascunho].nome}”`}
                </button>
              </form>
              {r.tarefas.length ? (
                <ul className="mt-4 flex flex-col gap-2">
                  {r.tarefas.map((t, i) => (
                    <li key={`${t.titulo}-${i}`} className="flex items-center gap-3 rounded-[10px] border border-line px-3 py-2.5">
                      <span className="flex-1 text-[15px] font-medium text-navy">{t.titulo}</span>
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 text-[12px] font-semibold text-navy ring-1 ring-line">
                        {QUADRANTES[quadrante(t.urgente, t.importante)].nome}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${t.titulo}`}
                        onClick={() => atualizar({ tarefas: r.tarefas.filter((_, j) => j !== i) })}
                        className="rounded px-1.5 text-lg leading-none text-soft hover:text-navy"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-body">No tasks yet. One is enough to set up your day.</p>
              )}
            </section>
          ) : null}

          {tela === 6 ? (
            <section>
              <Cabeca
                passo="Step 4 of 4"
                titulo="Your day already has direction."
                texto={`What matters most sits inside your peak (${rotuloPico(pico)}). The rest sits outside it. You can adjust anything.`}
              />
              <div className="mt-6 rounded-[14px] bg-navy p-4 text-white sm:p-5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-semibold">
                    Today · {NOME_EXIBIDO[r.contexto ?? "pessoal"]}
                    {r.tarefas.length ? "" : " · example"}
                  </span>
                  <span className="text-white/70">Peak {rotuloPico(pico)}</span>
                </div>
                <ul className="mt-3 flex flex-col gap-2">
                  {dia.map((t, i) => (
                    <li key={`${t.titulo}-${i}`} className="flex gap-3">
                      <span className="w-14 shrink-0 pt-2.5 text-[13px] font-semibold text-orange">{t.hora ? horaExibida(t.hora) : "—"}</span>
                      <div className={`flex-1 rounded-[10px] px-3.5 py-2.5 ${t.hora ? "bg-orange text-navy" : "bg-white/10 text-white"}`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold">{t.titulo}</p>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${t.hora ? "bg-navy text-white" : "bg-white/15"}`}>
                            {QUADRANTES[t.quad].nome}
                          </span>
                        </div>
                        <p className={`mt-0.5 text-[12px] ${t.hora ? "text-navy/80" : "text-white/70"}`}>{MOTIVO[t.quad]}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 border-t border-white/15 pt-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange">Suggestion</p>
                  <p className="mt-1.5 text-sm leading-relaxed">
                    {primeiraNoPico
                      ? `“${primeiraNoPico.titulo}” is set for ${horaExibida(primeiraNoPico.hora)}. If your day changes, just drag it in the planner and the matrix adjusts.`
                      : "Nothing important for today: the peak stays open for whatever comes up."}
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-white/65">
                    Based on: the deadlines you set and your energy peak. You can change everything in the app.
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {tela === 7 ? (
            <section>
              <Cabeca
                passo="Almost there"
                titulo="Choose how you want to continue."
                texto="The full daily matrix is free. Pro adds more depth, with no rush to decide."
              />
              <div className="mt-6 rounded-[14px] border-[1.5px] border-navy p-5">
                <div className="flex items-baseline justify-between">
                  <p className="font-bold text-navy">SmartDayZ Free</p>
                  <p className="text-xl font-extrabold text-navy">Free</p>
                </div>
                <ul className="mt-3 flex flex-col gap-1.5 text-sm text-body">
                  <li className="flex gap-2"><Check />Planner, tasks, and full matrix</li>
                  <li className="flex gap-2"><Check />1 planner · 30-day history</li>
                </ul>
                <button type="button" onClick={() => concluir("gratuito")} className={`${botao.primario} mt-4 w-full`}>
                  Start for free
                </button>
              </div>
              <div className="mt-3 rounded-[14px] border border-line bg-canvas p-5">
                <div className="flex items-baseline justify-between">
                  <p className="font-bold text-navy">SmartDayZ Pro</p>
                  <p className="text-xl font-extrabold text-navy">{trialDias > 0 ? `${trialDias} days free` : "Monthly"}</p>
                </div>
                <ul className="mt-3 flex flex-col gap-1.5 text-sm text-body">
                  <li className="flex gap-2"><Check />Several planners, each with its own matrix</li>
                  <li className="flex gap-2"><Check />Unlimited history and peak report</li>
                  <li className="flex gap-2"><Check />Export your planner (.ics and PDF)</li>
                  <li className="flex gap-2"><Check />AI help on stuck tasks and sync across devices</li>
                </ul>
                <p className="mt-3 text-[12px] text-body">
                  {trialDias > 0 ? `${trialDias}-day free trial with a card on file. We email you before the first charge. ` : ""}Billed monthly. Cancel anytime, right from your account.
                </p>
                <button type="button" onClick={() => concluir("pro")} className={`${botao.secundario} mt-4 w-full`}>
                  {trialDias > 0 ? "Start free trial" : "Get Pro"}
                </button>
              </div>
            </section>
          ) : null}

          {tela > TOTAL ? (
            <section className="flex flex-1 flex-col items-center justify-center text-center" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-orange" aria-hidden />
              <p className="mt-4 text-sm text-body">Opening your planner…</p>
            </section>
          ) : null}

          {/* rodapé de navegação */}
          {tela <= TOTAL ? (
            <div className="mt-auto flex items-center gap-3 pt-8">
              {tela > 1 ? (
                <button type="button" onClick={() => setTela(tela - 1)} className={`${botao.secundario} flex-1 sm:flex-none`}>
                  Back
                </button>
              ) : null}
              {tela < TOTAL ? (
                <button
                  type="button"
                  onClick={avancar}
                  disabled={faltaPerfil}
                  className={`${botao.primario} flex-1 disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  Continue
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
