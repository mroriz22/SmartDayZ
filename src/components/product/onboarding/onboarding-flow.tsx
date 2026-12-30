"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { trackClient } from "@/factory/useAccess";
import { Check, Logo, botao } from "@/components/product/landing/lp-ui";
import {
  FAIXA,
  NAO_SEI,
  ORDEM_QUADRANTES,
  formatarHora,
  quadrante,
  quadrantes,
  rotuloPico,
  type RespostaDia,
} from "@/lib/product/matriz";
import { PRECO_PRO_BR } from "@/lib/billing/preco-br";
import { rota, type Lingua } from "@/lib/lingua";
import {
  gravarPerfilNaAgenda,
  lerRespostas,
  montarDia,
  perfilDe,
  salvarRespostas,
  semearAgenda,
  type Contexto,
  type Janela,
  type RespostasOnboarding,
  type TarefaOnboarding,
} from "@/lib/product/onboarding";
import { SonoPerguntas } from "./sono-perguntas";

/**
 * Onboarding de primeira entrada (/quiz e /br/quiz) — design de 23/09/2026, 7 telas.
 * O passo 1 acha o pico pelos horários de sono (sono-perguntas.tsx); quem trabalha em turnos ou
 * prefere escolher responde o período e as horas do dia, que é o quiz de antes.
 * Com ?refazer=1 (perfil da agenda) só o passo 1 aparece, e a pessoa volta para a agenda.
 * Textos em inglês ou português (função textos); os ids gravados (janela, dia, contexto) são os mesmos.
 * As escolhas ficam no aparelho e o dia montado vira a agenda de /app.
 * Desvios do design registrados em DESVIOS-LP-ONBOARDING.md.
 */

const TOTAL = 7;

const seletor =
  "w-full rounded-[10px] border-[1.5px] border-line bg-white px-3 py-2.5 text-[15px] font-semibold text-navy outline-none focus:border-orange";

const HORAS_DO_DIA = Array.from({ length: 24 }, (_, h) => h);

type Periodo = Exclude<Janela, typeof NAO_SEI>;

/**
 * Os textos do onboarding nas duas versões: /quiz (inglês, hora de 12 h) e /br/quiz
 * (português, hora de 24 h). Os ids gravados (janela, dia, contexto) são os mesmos nas duas.
 */
function textos(lingua: Lingua) {
  /** Hora mostrada: 3 PM ou 15h; o valor gravado segue 0–23. */
  const hh = (h: number) => formatarHora(h, lingua);
  const faixa = (p: Periodo) => `${hh(FAIXA[p].de)}–${hh(FAIXA[p].ate)}`;
  if (lingua === "pt") {
    const RENDE: Record<Periodo, string> = {
      manha: "de manhã",
      tarde: "à tarde",
      "tarde-noite": "do fim da tarde à noite",
      madrugada: "de madrugada",
    };
    return {
      hh,
      // na versão BR o nome mostrado é o próprio nome gravado na agenda
      nomeExibido: { pessoal: "Pessoal", trabalho: "Trabalho", meta: "Meta Principal" } as Record<Contexto, string>,
      janelas: [
        { id: "manha", nome: "Manhã", horas: faixa("manha") },
        { id: "tarde", nome: "Tarde", horas: faixa("tarde") },
        { id: "tarde-noite", nome: "Fim da tarde e noite", horas: faixa("tarde-noite") },
        { id: "madrugada", nome: "Madrugada", horas: faixa("madrugada") },
        { id: NAO_SEI, nome: "Não sei", horas: "A agenda usa a média do estudo: 3 a 8 horas depois de acordar" },
      ] as { id: Janela; nome: string; horas: string }[],
      motivoDoPico(janela: Janela | null, dia: RespostaDia | null) {
        const partes = [
          dia && dia !== NAO_SEI ? `seu dia vai das ${hh(dia.comeca)} às ${hh(dia.termina)}` : "",
          janela && janela !== NAO_SEI ? `você rende melhor ${RENDE[janela]}` : "",
        ].filter(Boolean);
        if (!partes.length) return "Sem as respostas, a agenda começa neste horário médio. Você muda o pico no seu perfil quando quiser.";
        return `Como ${partes.join(" e ")}, é este horário que a agenda destaca. Ele vem da sua escolha, não da conta do sono. Dá para mudar no seu perfil.`;
      },
      contextos: [
        { id: "pessoal", sigla: "P", texto: "Casa, saúde, estudos e compromissos seus." },
        { id: "trabalho", sigla: "T", texto: "Entregas, reuniões e pedidos de clientes." },
        { id: "meta", sigla: "M", texto: "Uma meta específica, com prazo próprio." },
      ] as { id: Contexto; sigla: string; texto: string }[],
      exemploDia: [
        { titulo: "Enviar proposta para o cliente", urgente: true, importante: true },
        { titulo: "Estudar para a certificação", urgente: false, importante: true },
      ] as TarefaOnboarding[],
      motivo: {
        q1: "Urgente e importante: no começo do seu pico.",
        q2: "Importante, sem prazo: com hora marcada no pico, antes de virar urgência.",
        q3: "Urgente, mas pouco importante: fora do pico. Dá para delegar.",
        q4: "Nem urgente, nem importante: fora do pico. Veja se precisa mesmo estar aqui.",
      } as Record<string, string>,
      sim: "sim",
      nao: "não",
      erroEmail: "Confira o e-mail, ou deixe em branco por enquanto.",
      voltarInicio: "Voltar para o início",
      pular: "Pular",
      t1Titulo: "Seu dia, com direção.",
      t1Texto: "Quatro passos curtos e seu primeiro dia fica montado. Só o primeiro é obrigatório: é ele que acha o seu pico.",
      t1Nome: "Como podemos te chamar?",
      t1NomeExemplo: "Seu nome",
      t1Email: "E-mail",
      t1EmailExemplo: "voce@exemplo.com",
      t1EmailAjuda: "Se quiser, deixe aqui: ele já aparece preenchido quando você criar a conta. Até lá, fica só neste aparelho.",
      t2Passo: "Passo 1 de 4",
      t2TituloSono: "A que horas você dorme e acorda?",
      t2TextoSono: "Pelo seu sono dá para estimar o seu pico de energia: as horas em que você tende a render mais. A agenda destaca esse horário para o que é importante.",
      t2Voltar: "Voltar para as perguntas do sono",
      refazerPasso: "Seu pico de energia",
      refazerSalvar: "Salvar",
      refazerCancelar: "Cancelar",
      t2Titulo: "Quando você rende melhor?",
      t2Texto: "Escolha o período em que você sente que rende mais e as horas do seu dia. Não sabe? Escolha “Não sei”.",
      t2Grupo: "Quando você rende melhor",
      t2Dia: "E o seu dia, vai de que horas a que horas?",
      t2Comeca: "Meu dia começa às",
      t2Termina: "e termina às",
      t2DiaSeguinte: (h: number) => `Termina às ${hh(h)} do dia seguinte.`,
      t2Meianoite: "Pode passar da meia-noite: por exemplo, começa às 12h e termina às 3h.",
      naoSei: "Não sei",
      seuPico: "Seu pico",
      t2Responda: "Responda as duas perguntas e o seu pico aparece aqui.",
      t3Passo: "Passo 2 de 4",
      t3Titulo: "Qual agenda você quer montar primeiro?",
      t3Texto: "Cada agenda tem seus próprios compromissos e sua matriz. Você começa com uma; no Pro pode ter várias.",
      t3Grupo: "Agenda",
      t4Passo: "Antes do passo 3",
      t4Titulo: "Urgente e importante são perguntas diferentes.",
      t4Texto: "Urgente é quando tem prazo ou alguém esperando. Importante é quando muda algo que importa para você. Em cinco experimentos, as pessoas tenderam a escolher a tarefa urgente mesmo quando a outra valia mais (Zhu, Yang e Hsee, 2018). Teste neste exemplo:",
      t4Exemplo: "Estudar para a prova do mês que vem",
      urgente: "Urgente",
      importante: "Importante",
      t4VaiPara: "Vai para:",
      t4Q2: "Ainda falta um mês, mas a prova importa. Marque um horário antes que vire urgência.",
      t4Q1: "Se a prova fosse amanhã, entraria aqui: faça logo, de preferência no seu pico.",
      t4Q3: "Com prazo e pouca importância, dá para passar para alguém ou negociar.",
      t4Q4: "Sem prazo e sem importância, ela sai da lista de hoje.",
      t5Passo: "Passo 3 de 4",
      t5Titulo: "Qual tarefa você quer resolver primeiro?",
      t5Texto: "Adicione até três e marque se são urgentes ou importantes. A matriz faz o resto.",
      t5Tarefa: "Tarefa",
      t5Exemplo: "Ex.: Enviar proposta para o cliente",
      t5Limite: "Limite de três tarefas",
      t5Adicionar: (q: string) => `Adicionar como “${q}”`,
      t5Remover: (titulo: string) => `Remover ${titulo}`,
      t5Vazio: "Nenhuma tarefa ainda. Uma já basta para montar o dia.",
      t6Passo: "Passo 4 de 4",
      t6Titulo: "Seu dia já tem direção.",
      t6Texto: (pico: string) => `O que é importante ficou no seu pico (${pico}). O resto ficou sem hora, para você encaixar. Tudo pode ser ajustado.`,
      hoje: "Hoje",
      exemplo: " · exemplo",
      pico: "Pico",
      sugestao: "Sugestão",
      t6Sugestao: (titulo: string, hora: string) =>
        `“${titulo}” ficou às ${hora}. Se o dia mudar, abra a tarefa na Matriz e troque o horário.`,
      t6Livre: "Nada importante para hoje: o pico fica livre para o que aparecer.",
      t6Base: "Com base em: o que você marcou como urgente e importante e o seu pico de energia. Dá para mudar tudo no app.",
      t7Passo: "Quase lá",
      t7Titulo: "Escolha como quer seguir.",
      t7Texto: "A matriz do dia completa é grátis. O Pro traz mais recursos, sem pressa para decidir.",
      gratuito: "SmartDayZ Gratuito",
      gratis: "Grátis",
      g1: "Agenda, tarefas e matriz completa",
      g2: "1 agenda · histórico de 30 dias",
      comecarGratis: "Começar grátis",
      precoPro: (trialDias: number) => (trialDias > 0 ? `${trialDias} dias grátis` : `${PRECO_PRO_BR}/mês`),
      p1: "Várias agendas, cada uma com sua matriz",
      p2: "Histórico ilimitado e relatório do pico",
      p3: "Exportar a agenda (.ics e PDF)",
      p4: "IA na tarefa travada e sincronia entre aparelhos",
      proNota: (trialDias: number) =>
        `${trialDias > 0 ? `${trialDias} dias grátis com o cartão cadastrado, depois ${PRECO_PRO_BR} por mês. Avisamos por e-mail antes da primeira cobrança. ` : `${PRECO_PRO_BR} por mês no cartão. `}Cancele quando quiser, direto na sua conta.`,
      experimentar: (trialDias: number) => (trialDias > 0 ? "Começar o teste grátis" : "Assinar o Pro"),
      abrindo: "Abrindo sua agenda…",
      voltar: "Voltar",
      continuar: "Continuar",
    };
  }
  const RENDE: Record<Periodo, string> = {
    manha: "in the morning",
    tarde: "in the afternoon",
    "tarde-noite": "from late afternoon into the evening",
    madrugada: "in the early hours",
  };
  return {
    hh,
    /** Nome de cada contexto na tela. O valor gravado no store da agenda continua o de NOME_CONTEXTO. */
    nomeExibido: { pessoal: "Personal", trabalho: "Work", meta: "Main Goal" } as Record<Contexto, string>,
    janelas: [
      { id: "manha", nome: "Morning", horas: faixa("manha") },
      { id: "tarde", nome: "Afternoon", horas: faixa("tarde") },
      { id: "tarde-noite", nome: "Evening", horas: faixa("tarde-noite") },
      { id: "madrugada", nome: "Late night", horas: faixa("madrugada") },
      { id: NAO_SEI, nome: "Not sure", horas: "The planner uses the study's average: 3 to 8 hours after waking up" },
    ] as { id: Janela; nome: string; horas: string }[],
    /** Por que o pico ficou onde ficou, com as palavras das respostas. */
    motivoDoPico(janela: Janela | null, dia: RespostaDia | null) {
      const partes = [
        dia && dia !== NAO_SEI ? `your day runs from ${hh(dia.comeca)} to ${hh(dia.termina)}` : "",
        janela && janela !== NAO_SEI ? `you do your best work ${RENDE[janela]}` : "",
      ].filter(Boolean);
      if (!partes.length) return "Without your answers, the planner starts with this average time. You can change your peak in your profile anytime.";
      return `Since ${partes.join(" and ")}, this is the time the planner highlights. It comes from your choice, not from the sleep math. You can change it in your profile.`;
    },
    contextos: [
      { id: "pessoal", sigla: "P", texto: "Home, health, study, and your own appointments." },
      { id: "trabalho", sigla: "T", texto: "Deliverables, meetings, and client requests." },
      { id: "meta", sigla: "M", texto: "One specific goal with its own deadline." },
    ] as { id: Contexto; sigla: string; texto: string }[],
    exemploDia: [
      { titulo: "Send proposal to client", urgente: true, importante: true },
      { titulo: "Study for certification", urgente: false, importante: true },
    ] as TarefaOnboarding[],
    motivo: {
      q1: "Urgent and important: early in your peak.",
      q2: "Important, no deadline: a set time in your peak, before it turns urgent.",
      q3: "Urgent but not very important: outside your peak. You can delegate it.",
      q4: "Neither urgent nor important: outside your peak. Reassess whether it needs to be here.",
    } as Record<string, string>,
    sim: "yes",
    nao: "no",
    erroEmail: "Check the email address, or leave it blank for now.",
    voltarInicio: "Back to home",
    pular: "Skip",
    t1Titulo: "Your day, with direction.",
    t1Texto: "Four short steps and your first day is set up. Only the first step is required: it finds your peak.",
    t1Nome: "What should we call you?",
    t1NomeExemplo: "Your name",
    t1Email: "E-mail",
    t1EmailExemplo: "you@example.com",
    t1EmailAjuda: "Optional. It will be filled in for you if you create an account. Until then it stays on this device only.",
    t2Passo: "Step 1 of 4",
    t2TituloSono: "When do you sleep and wake up?",
    t2TextoSono: "Your sleep can give an estimate of your energy peak: the hours when you tend to do your best work. The planner highlights that time for what matters most.",
    t2Voltar: "Back to the sleep questions",
    refazerPasso: "Your energy peak",
    refazerSalvar: "Save",
    refazerCancelar: "Cancel",
    t2Titulo: "When do you do your best work?",
    t2Texto: "Pick the part of the day when you feel you do your best work, and your day’s hours. Not sure? Choose “Not sure”.",
    t2Grupo: "When do you do your best work",
    t2Dia: "And what are your day’s hours?",
    t2Comeca: "My day starts at",
    t2Termina: "and ends at",
    t2DiaSeguinte: (h: number) => `Ends at ${hh(h)} the next day.`,
    t2Meianoite: "It can run past midnight: for example, start at 12 PM and end at 3 AM.",
    naoSei: "Not sure",
    seuPico: "Your peak",
    t2Responda: "Answer both questions and your peak will appear here.",
    t3Passo: "Step 2 of 4",
    t3Titulo: "Which planner do you want to set up first?",
    t3Texto: "Each planner has its own schedule and matrix. You start with one; Pro lets you have several.",
    t3Grupo: "Planner",
    t4Passo: "Before step 3",
    t4Titulo: "Urgent and important are different questions.",
    t4Texto: "Urgent means there's a deadline or someone is waiting. Important means it changes something that matters to you. In five experiments, people tended to pick the urgent task even when the other one was worth more (Zhu, Yang and Hsee, 2018). Try it on this example:",
    t4Exemplo: "Study for next month’s exam",
    urgente: "Urgent",
    importante: "Important",
    t4VaiPara: "Goes to:",
    t4Q2: "There's still a month to go, but the exam matters. Set a time for it before it turns urgent.",
    t4Q1: "If the exam were tomorrow, it would go here: do it now, ideally in your peak.",
    t4Q3: "With a deadline but little importance, you can hand it off or negotiate.",
    t4Q4: "No deadline and not important, so it comes off today's list.",
    t5Passo: "Step 3 of 4",
    t5Titulo: "Which task do you want to sort out first?",
    t5Texto: "Add up to three and mark them urgent or important. The matrix does the rest.",
    t5Tarefa: "Task",
    t5Exemplo: "e.g. Send proposal to client",
    t5Limite: "Three-task limit reached",
    t5Adicionar: (q: string) => `Add as “${q}”`,
    t5Remover: (titulo: string) => `Remove ${titulo}`,
    t5Vazio: "No tasks yet. One is enough to set up your day.",
    t6Passo: "Step 4 of 4",
    t6Titulo: "Your day already has direction.",
    t6Texto: (pico: string) => `What matters most sits in your peak (${pico}). The rest has no set time yet, so you can fit it in. You can adjust anything.`,
    hoje: "Today",
    exemplo: " · example",
    pico: "Peak",
    sugestao: "Suggestion",
    t6Sugestao: (titulo: string, hora: string) =>
      `“${titulo}” is set for ${hora}. If your day changes, open the task in the Matrix and change the time.`,
    t6Livre: "Nothing important for today: the peak stays open for whatever comes up.",
    t6Base: "Based on: what you marked as urgent and important, and your energy peak. You can change everything in the app.",
    t7Passo: "Almost there",
    t7Titulo: "Choose how you want to continue.",
    t7Texto: "The full daily matrix is free. Pro adds more depth, with no rush to decide.",
    gratuito: "SmartDayZ Free",
    gratis: "Free",
    g1: "Planner, tasks, and full matrix",
    g2: "1 planner · 30-day history",
    comecarGratis: "Start for free",
    precoPro: (trialDias: number) => (trialDias > 0 ? `${trialDias} days free` : "Monthly"),
    p1: "Several planners, each with its own matrix",
    p2: "Unlimited history and peak report",
    p3: "Export your planner (.ics and PDF)",
    p4: "AI help on stuck tasks and sync across devices",
    proNota: (trialDias: number) =>
      `${trialDias > 0 ? `${trialDias}-day free trial, no card needed. ` : ""}Billed monthly. Cancel anytime, right from your account.`,
    experimentar: () => "Try Pro",
    abrindo: "Opening your planner…",
    voltar: "Back",
    continuar: "Continue",
  };
}

const vazio: RespostasOnboarding = { nome: "", email: "", modo: "sono", sono: null, janela: null, dia: null, contexto: null, tarefas: [] };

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
  sim,
  nao,
}: {
  rotulo: string;
  ligado: boolean;
  aoTrocar: () => void;
  sim: string;
  nao: string;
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
      {rotulo}: {ligado ? sim : nao}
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

/** Em inglês sem a oferta do Pro (src/lib/billing/oferta.ts): os passos que falavam dele. */
const SEM_OFERTA = {
  t3Texto: "Your planner has its own schedule and matrix. Pick the part of your life you want to sort out first.",
  t7Titulo: "Your planner is ready.",
  t7Texto: "SmartDayZ is free for now. Open your planner and start: you don't need an account.",
  gratuito: "SmartDayZ",
};

/** `oferecePro`: o interruptor da oferta, lido no servidor pela página. `refazer`: só o passo do pico. */
export function OnboardingFlow({
  trialDias,
  lingua = "en",
  oferecePro = true,
  refazer = false,
}: {
  trialDias: number;
  lingua?: Lingua;
  oferecePro?: boolean;
  refazer?: boolean;
}) {
  const x = oferecePro ? textos(lingua) : { ...textos(lingua), ...SEM_OFERTA };
  const QUADRANTES = quadrantes(lingua);
  /** "09:00" (horário gravado no dia) para "9 AM" ou "9h". */
  const horaExibida = (hhmm: string) => x.hh(Number(hhmm.split(":")[0]));
  const [tela, setTela] = useState(refazer ? 2 : 1);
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

  const perfil = perfilDe(r);
  const pico = perfil.pico;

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
      setErroEmail(x.erroEmail);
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

  /** O que vai para a medição: o resultado. Os horários de sono não saem do aparelho. */
  function medidaDoPerfil() {
    if (r.modo !== "escolha") return { modo: "sono", tipo: perfil.tipo, pico: rotuloPico(pico) };
    return {
      modo: "escolha",
      janela: r.janela,
      dia: r.dia && r.dia !== NAO_SEI ? `${r.dia.comeca}-${r.dia.termina}` : r.dia,
      pico: rotuloPico(pico),
    };
  }

  function salvarPico() {
    setTela(TOTAL + 1);
    salvarRespostas(r);
    gravarPerfilNaAgenda(perfil);
    void trackClient("pico_refeito", { ...medidaDoPerfil(), lingua });
    window.location.href = rota(lingua, "app");
  }

  function concluir(plano: "gratuito" | "pro") {
    setTela(TOTAL + 1);
    salvarRespostas({ ...r, concluidoEm: new Date().toISOString() });
    const semeou = semearAgenda(r.contexto, r.tarefas, perfil);
    void trackClient("onboarding_concluido", {
      plano,
      ...medidaDoPerfil(),
      lingua,
      contexto: r.contexto,
      tarefas: r.tarefas.length,
      agenda_criada: semeou,
    });
    const utm = "utm_source=quiz&utm_medium=onboarding&utm_campaign=lancamento_set2026";
    // Na versão BR a agenda abre a oferta do teste depois do cadastro (o cartão é pedido na página do Asaas).
    const pro = lingua === "pt" ? "&plano=pro" : "";
    window.location.href = plano === "pro" ? `${rota(lingua, "cadastro")}${pro}&${utm}` : rota(lingua, "app");
  }

  const perfilRespondido = !!(r.janela || r.dia);
  // o pico precisa das respostas ("Não sei" conta, para quem escolhe o horário) antes de seguir
  const faltaPerfil = tela === 2 && !perfil.completo;
  const peloSono = r.modo !== "escolha";
  const dia = montarDia(r.tarefas.length ? r.tarefas : x.exemploDia, pico);
  const primeiraNoPico = dia.find((t) => t.hora);
  const alvoRascunho = quadrante(rascunho.urgente, rascunho.importante);
  const alvoExemplo = quadrante(exUrg, exImp);

  return (
    <main className="font-display flex flex-1 justify-center bg-canvas px-3 py-4 text-navy sm:px-6 sm:py-10">
      <div className="flex w-full max-w-[486px] flex-col rounded-[18px] bg-white p-5 shadow-[0_20px_50px_-24px_rgba(11,26,64,0.3)] sm:min-h-[760px] sm:p-6">
        {/* topo */}
        <div className="grid grid-cols-3 items-center">
          <Link href={rota(lingua, "home")} aria-label={x.voltarInicio} className="justify-self-start rounded-md focus-visible:outline-2 focus-visible:outline-navy">
            <Logo tamanho="h-6 w-6" />
          </Link>
          <p className="justify-self-center text-sm text-body" aria-live="polite">
            {tela <= TOTAL && !refazer ? `${tela} / ${TOTAL}` : ""}
          </p>
          {tela < TOTAL && tela !== 2 ? (
            <button
              type="button"
              onClick={() => setTela(tela + 1)}
              className="justify-self-end rounded-md px-2 py-1 text-sm text-body hover:bg-canvas hover:text-navy"
            >
              {x.pular}
            </button>
          ) : (
            <span />
          )}
        </div>
        {refazer ? null : (
          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-orange transition-[width] duration-300"
              style={{ width: `${(Math.min(tela, TOTAL + 1) - 1) * (100 / TOTAL)}%` }}
            />
          </div>
        )}

        <div className="mt-7 flex flex-1 flex-col">
          {tela === 1 ? (
            <section>
              <Logo comNome={false} tamanho="h-12 w-12" />
              <h1 className="mt-6 text-[30px] font-extrabold leading-[1.12] tracking-[-0.025em] text-navy">
                {x.t1Titulo}
              </h1>
              <p className="mt-2.5 text-[16px] leading-relaxed text-body">{x.t1Texto}</p>
              <label htmlFor={`${id}-nome`} className="mt-6 block text-[13px] font-medium text-navy">
                {x.t1Nome}
              </label>
              <input
                id={`${id}-nome`}
                value={r.nome}
                onChange={(e) => atualizar({ nome: e.target.value })}
                placeholder={x.t1NomeExemplo}
                autoComplete="name"
                className="mt-1.5 w-full rounded-[10px] border border-line px-3 py-2.5 text-[15px] shadow-[inset_0_1px_2px_rgba(11,26,64,0.06)] outline-none focus:border-orange"
              />
              <label htmlFor={`${id}-email`} className="mt-4 block text-[13px] font-medium text-navy">
                {x.t1Email}
              </label>
              <input
                id={`${id}-email`}
                type="email"
                value={r.email}
                onChange={(e) => atualizar({ email: e.target.value })}
                placeholder={x.t1EmailExemplo}
                autoComplete="email"
                aria-invalid={!!erroEmail}
                aria-describedby={`${id}-email-ajuda`}
                className="mt-1.5 w-full rounded-[10px] border border-line px-3 py-2.5 text-[15px] shadow-[inset_0_1px_2px_rgba(11,26,64,0.06)] outline-none focus:border-orange"
              />
              <p id={`${id}-email-ajuda`} className={`mt-2 text-[12px] ${erroEmail ? "text-orange-text" : "text-body"}`}>
                {erroEmail || x.t1EmailAjuda}
              </p>
            </section>
          ) : null}

          {tela === 2 && peloSono ? (
            <section>
              <Cabeca passo={refazer ? x.refazerPasso : x.t2Passo} titulo={x.t2TituloSono} texto={x.t2TextoSono} />
              <SonoPerguntas
                valor={r.sono}
                aoMudar={(sono) => atualizar({ sono })}
                aoEscolherHorario={() => {
                  atualizar({ modo: "escolha" });
                  window.scrollTo({ top: 0 });
                }}
                lingua={lingua}
              />
            </section>
          ) : null}

          {tela === 2 && !peloSono ? (
            <section>
              <Cabeca
                passo={refazer ? x.refazerPasso : x.t2Passo}
                titulo={x.t2Titulo}
                texto={x.t2Texto}
              />
              <button
                type="button"
                onClick={() => atualizar({ modo: "sono" })}
                className="mt-3 rounded-md py-1 text-left text-sm font-semibold text-navy underline underline-offset-4 hover:text-orange-text focus-visible:outline-2 focus-visible:outline-navy"
              >
                {x.t2Voltar}
              </button>
              <div role="radiogroup" aria-label={x.t2Grupo} className="mt-6 flex flex-col gap-2.5">
                {x.janelas.map((j) => (
                  <Escolha key={j.id} selecionado={r.janela === j.id} aoEscolher={() => atualizar({ janela: j.id })}>
                    <span className="flex-1">
                      <span className="block font-semibold text-navy">{j.nome}</span>
                      <span className="block text-[13px] text-body">{j.horas}</span>
                    </span>
                  </Escolha>
                ))}
              </div>
              <p className="mt-6 text-[15px] font-semibold text-navy">{x.t2Dia}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[13px] font-medium text-navy">
                  {x.t2Comeca}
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
                        {x.hh(h)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-medium text-navy">
                  {x.t2Termina}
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
                        {x.hh(h)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="mt-1.5 text-[12px] text-body">
                {diaRasc.comeca !== null && diaRasc.termina !== null && diaRasc.termina <= diaRasc.comeca
                  ? x.t2DiaSeguinte(diaRasc.termina)
                  : x.t2Meianoite}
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
                {x.naoSei}
              </button>
              <div className="mt-5 rounded-[12px] bg-navy px-4 py-3.5 text-white" aria-live="polite">
                {perfilRespondido ? (
                  <>
                    <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-orange">{x.seuPico}</p>
                    <p className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em]">{rotuloPico(pico, lingua)}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-white/75">{x.motivoDoPico(r.janela, r.dia)}</p>
                  </>
                ) : (
                  <p className="text-[13px] leading-relaxed text-white/75">{x.t2Responda}</p>
                )}
              </div>
            </section>
          ) : null}

          {tela === 3 ? (
            <section>
              <Cabeca
                passo={x.t3Passo}
                titulo={x.t3Titulo}
                texto={x.t3Texto}
              />
              <div role="radiogroup" aria-label={x.t3Grupo} className="mt-6 flex flex-col gap-2.5">
                {x.contextos.map((c) => (
                  <Escolha key={c.id} selecionado={r.contexto === c.id} aoEscolher={() => atualizar({ contexto: c.id })}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-navy text-sm font-bold text-white">
                      {c.sigla}
                    </span>
                    <span>
                      <span className="block font-semibold text-navy">{x.nomeExibido[c.id]}</span>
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
                passo={x.t4Passo}
                titulo={x.t4Titulo}
                texto={x.t4Texto}
              />
              <div className="mt-6 rounded-[12px] border border-line bg-canvas p-4">
                <p className="font-semibold text-navy">{x.t4Exemplo}</p>
                <div className="mt-3 flex gap-2">
                  <Marca rotulo={x.urgente} sim={x.sim} nao={x.nao} ligado={exUrg} aoTrocar={() => setExUrg(!exUrg)} />
                  <Marca rotulo={x.importante} sim={x.sim} nao={x.nao} ligado={exImp} aoTrocar={() => setExImp(!exImp)} />
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm text-body" aria-live="polite">
                  {x.t4VaiPara}
                  <span className="rounded-full bg-orange px-3 py-1 text-[13px] font-semibold text-navy">
                    {QUADRANTES[alvoExemplo].nome}
                  </span>
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-body">
                  {alvoExemplo === "q2"
                    ? x.t4Q2
                    : alvoExemplo === "q1"
                      ? x.t4Q1
                      : alvoExemplo === "q3"
                        ? x.t4Q3
                        : x.t4Q4}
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
                passo={x.t5Passo}
                titulo={x.t5Titulo}
                texto={x.t5Texto}
              />
              <form
                className="mt-6 rounded-[12px] border border-line bg-canvas p-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  adicionarTarefa();
                }}
              >
                <input
                  aria-label={x.t5Tarefa}
                  value={rascunho.titulo}
                  onChange={(e) => setRascunho({ ...rascunho, titulo: e.target.value })}
                  placeholder={x.t5Exemplo}
                  maxLength={120}
                  disabled={r.tarefas.length >= 3}
                  className="w-full rounded-[10px] border border-line bg-white px-3 py-2.5 text-[15px] outline-none focus:border-orange disabled:opacity-60"
                />
                <div className="mt-2.5 flex gap-2">
                  <Marca rotulo={x.urgente} sim={x.sim} nao={x.nao} ligado={rascunho.urgente} aoTrocar={() => setRascunho({ ...rascunho, urgente: !rascunho.urgente })} />
                  <Marca rotulo={x.importante} sim={x.sim} nao={x.nao} ligado={rascunho.importante} aoTrocar={() => setRascunho({ ...rascunho, importante: !rascunho.importante })} />
                </div>
                <button
                  type="submit"
                  disabled={!rascunho.titulo.trim() || r.tarefas.length >= 3}
                  className={`${botao.escuro} mt-2.5 w-full disabled:cursor-not-allowed disabled:bg-soft/70`}
                >
                  {r.tarefas.length >= 3 ? x.t5Limite : x.t5Adicionar(QUADRANTES[alvoRascunho].nome)}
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
                        aria-label={x.t5Remover(t.titulo)}
                        onClick={() => atualizar({ tarefas: r.tarefas.filter((_, j) => j !== i) })}
                        className="rounded px-1.5 text-lg leading-none text-soft hover:text-navy"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-body">{x.t5Vazio}</p>
              )}
            </section>
          ) : null}

          {tela === 6 ? (
            <section>
              <Cabeca
                passo={x.t6Passo}
                titulo={x.t6Titulo}
                texto={x.t6Texto(rotuloPico(pico, lingua))}
              />
              <div className="mt-6 rounded-[14px] bg-navy p-4 text-white sm:p-5">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-semibold">
                    {x.hoje} · {x.nomeExibido[r.contexto ?? "pessoal"]}
                    {r.tarefas.length ? "" : x.exemplo}
                  </span>
                  <span className="text-white/70">{x.pico} {rotuloPico(pico, lingua)}</span>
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
                        <p className={`mt-0.5 text-[12px] ${t.hora ? "text-navy/80" : "text-white/70"}`}>{x.motivo[t.quad]}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 border-t border-white/15 pt-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange">{x.sugestao}</p>
                  <p className="mt-1.5 text-sm leading-relaxed">
                    {primeiraNoPico
                      ? x.t6Sugestao(primeiraNoPico.titulo, horaExibida(primeiraNoPico.hora))
                      : x.t6Livre}
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-white/65">{x.t6Base}</p>
                </div>
              </div>
            </section>
          ) : null}

          {tela === 7 ? (
            <section>
              <Cabeca
                passo={x.t7Passo}
                titulo={x.t7Titulo}
                texto={x.t7Texto}
              />
              <div className="mt-6 rounded-[14px] border-[1.5px] border-navy p-5">
                <div className="flex items-baseline justify-between">
                  <p className="font-bold text-navy">{x.gratuito}</p>
                  <p className="text-xl font-extrabold text-navy">{x.gratis}</p>
                </div>
                <ul className="mt-3 flex flex-col gap-1.5 text-sm text-body">
                  <li className="flex gap-2"><Check />{x.g1}</li>
                  <li className="flex gap-2"><Check />{x.g2}</li>
                </ul>
                <button type="button" onClick={() => concluir("gratuito")} className={`${botao.primario} mt-4 w-full`}>
                  {x.comecarGratis}
                </button>
              </div>
              {oferecePro ? <div className="mt-3 rounded-[14px] border border-line bg-canvas p-5">
                <div className="flex items-baseline justify-between">
                  <p className="font-bold text-navy">SmartDayZ Pro</p>
                  <p className="text-xl font-extrabold text-navy">{x.precoPro(trialDias)}</p>
                </div>
                <ul className="mt-3 flex flex-col gap-1.5 text-sm text-body">
                  <li className="flex gap-2"><Check />{x.p1}</li>
                  <li className="flex gap-2"><Check />{x.p2}</li>
                  <li className="flex gap-2"><Check />{x.p3}</li>
                  <li className="flex gap-2"><Check />{x.p4}</li>
                </ul>
                <p className="mt-3 text-[12px] text-body">
                  {x.proNota(trialDias)}
                </p>
                <button type="button" onClick={() => concluir("pro")} className={`${botao.secundario} mt-4 w-full`}>
                  {x.experimentar(trialDias)}
                </button>
              </div> : null}
            </section>
          ) : null}

          {tela > TOTAL ? (
            <section className="flex flex-1 flex-col items-center justify-center text-center" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-orange" aria-hidden />
              <p className="mt-4 text-sm text-body">{x.abrindo}</p>
            </section>
          ) : null}

          {/* rodapé de navegação */}
          {tela <= TOTAL ? (
            <div className="mt-auto flex items-center gap-3 pt-8">
              {refazer ? (
                <Link href={rota(lingua, "app")} className={`${botao.secundario} flex-1 sm:flex-none`}>
                  {x.refazerCancelar}
                </Link>
              ) : null}
              {tela > 1 && !refazer ? (
                <button type="button" onClick={() => setTela(tela - 1)} className={`${botao.secundario} flex-1 sm:flex-none`}>
                  {x.voltar}
                </button>
              ) : null}
              {tela < TOTAL ? (
                <button
                  type="button"
                  onClick={refazer ? salvarPico : avancar}
                  disabled={faltaPerfil}
                  className={`${botao.primario} flex-1 disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {refazer ? x.refazerSalvar : x.continuar}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
