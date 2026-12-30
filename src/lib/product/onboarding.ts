import {
  definirPico,
  quadrante,
  normalizarDia,
  NAO_SEI,
  type RespostaDia,
  type RespostaPeriodo,
  type Pico,
  type QuadId,
} from "./matriz";
import { lerSono, type RespostaSono, type TipoSono } from "./sono";

/**
 * Persistência do onboarding (/quiz).
 *
 * - As respostas ficam em `smartdayz:onboarding` (localStorage). O /login lê
 *   nome e e-mail dali pra não pedir de novo — nada de dado pessoal na URL.
 * - O dia montado vira a agenda de verdade: se o aparelho ainda não tem
 *   agenda, gravamos o store `agenda.v3` no formato que public/agenda.html lê.
 *   Com `updatedAt: 0`, qualquer agenda que já exista na nuvem vence o merge
 *   (o app guarda backup do local antes), então o onboarding nunca apaga dado.
 * - O pico sai dos horários de sono (sono.ts) ou, para quem prefere, da escolha da pessoa. Vai no
 *   store como `peak`, com a origem; se a agenda já existia, o app lê daqui (`pico`) e adota.
 * - Os horários de sono ficam só aqui, neste aparelho. A agenda guarda o resultado: o pico, de onde
 *   ele veio e as horas em que o dia começa e termina.
 */

export const CHAVE_ONBOARDING = "smartdayz:onboarding";
const CHAVE_AGENDA = "agenda.v3";
const CHAVES_ANTIGAS = ["agenda.v2", "agenda.v1"];

export type Janela = RespostaPeriodo;
export type Contexto = "pessoal" | "trabalho" | "meta";

export type TarefaOnboarding = {
  titulo: string;
  urgente: boolean;
  importante: boolean;
};

/** Como o pico foi achado: pela conta do sono ou pela escolha da pessoa. */
export type Modo = "sono" | "escolha";

export type RespostasOnboarding = {
  nome: string;
  email: string;
  modo: Modo;
  sono: RespostaSono | null;
  janela: Janela | null;
  dia: RespostaDia | null;
  contexto: Contexto | null;
  tarefas: TarefaOnboarding[];
};

/** Nome da agenda no app (CTX_PRESETS em agenda.html). */
export const NOME_CONTEXTO: Record<Contexto, string> = {
  pessoal: "Pessoal",
  trabalho: "Trabalho",
  meta: "Meta Principal",
};

export type TarefaNoDia = TarefaOnboarding & {
  quad: QuadId;
  /** "HH:MM" dentro do pico, ou "" quando fica fora dele. */
  hora: string;
};

/** De onde veio o pico gravado em `store.peak.origem`. "mao" é o ajuste no perfil da agenda. */
export type OrigemPico = "sono" | "escolha" | "padrao" | "mao";

export type Perfil = {
  /** As perguntas obrigatórias foram respondidas. */
  completo: boolean;
  pico: Pico;
  origem: OrigemPico;
  tipo: TipoSono | null;
  /** O dia no formato da agenda (fim passa de 24 se atravessa a meia-noite), ou null. */
  dia: { inicio: number; fim: number } | null;
};

/** O que as respostas dizem até agora: o pico, de onde ele veio e o dia da pessoa. */
export function perfilDe(r: Pick<RespostasOnboarding, "modo" | "sono" | "janela" | "dia">): Perfil {
  if (r.modo !== "escolha") {
    const s = lerSono(r.sono);
    if (typeof s === "string") {
      return { completo: false, pico: definirPico(null, null), origem: "padrao", tipo: null, dia: null };
    }
    return { completo: true, pico: s.pico, origem: "sono", tipo: s.tipo, dia: normalizarDia(s.dia) };
  }
  const escolheu = !!r.janela && r.janela !== NAO_SEI;
  return {
    completo: !!r.janela && !!r.dia,
    pico: definirPico(r.janela ?? null, r.dia ?? null),
    origem: escolheu ? "escolha" : "padrao",
    tipo: null,
    dia: r.dia && r.dia !== NAO_SEI ? normalizarDia(r.dia) : null,
  };
}

/** O pico como a agenda grava em `store.peak`. */
function picoGravado(p: Perfil) {
  return { ...p.pico, origem: p.origem, ...(p.tipo ? { tipo: p.tipo } : {}) };
}

/** Monta o dia: o importante entra no pico em blocos de 2h; o resto fica sem hora, fora dele. */
export function montarDia(tarefas: TarefaOnboarding[], pico: Pico): TarefaNoDia[] {
  const peso: Record<QuadId, number> = { q1: 0, q2: 1, q3: 2, q4: 3 };
  let proxima = pico.inicio;
  return tarefas
    .map((t) => ({ ...t, quad: quadrante(t.urgente, t.importante) }))
    .sort((a, b) => peso[a.quad] - peso[b.quad])
    .map((t) => {
      if (!t.importante || proxima >= pico.fim) return { ...t, hora: "" };
      const hora = `${String(proxima % 24).padStart(2, "0")}:00`;
      proxima += 2;
      return { ...t, hora };
    });
}

export function salvarRespostas(r: RespostasOnboarding & { concluidoEm?: string }) {
  try {
    const p = perfilDe(r);
    // sem o perfil completo não vai pico: a agenda adotaria o horário médio como se fosse o da pessoa
    const achado = p.completo ? { pico: picoGravado(p), diaAgenda: p.dia } : {};
    localStorage.setItem(CHAVE_ONBOARDING, JSON.stringify({ ...r, pico: undefined, diaAgenda: undefined, ...achado }));
  } catch {
    /* modo anônimo ou armazenamento cheio: o fluxo segue sem guardar */
  }
}

export function lerRespostas(): Partial<RespostasOnboarding> | null {
  try {
    const bruto = localStorage.getItem(CHAVE_ONBOARDING);
    return bruto ? (JSON.parse(bruto) as Partial<RespostasOnboarding>) : null;
  } catch {
    return null;
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function agendaTemConteudo(): boolean {
  try {
    if (CHAVES_ANTIGAS.some((k) => localStorage.getItem(k))) return true;
    const bruto = localStorage.getItem(CHAVE_AGENDA);
    if (!bruto) return false;
    const s = JSON.parse(bruto) as {
      data?: Record<string, { events?: unknown[]; tasks?: unknown[] }>;
      daysOff?: unknown[];
    };
    if (Array.isArray(s.daysOff) && s.daysOff.length) return true;
    return Object.values(s.data ?? {}).some(
      (d) => (d?.events?.length ?? 0) + (d?.tasks?.length ?? 0) > 0,
    );
  } catch {
    // store ilegível: melhor não mexer
    return true;
  }
}

/**
 * Grava o primeiro dia na agenda do aparelho. Devolve false (e não toca em
 * nada) quando já existe agenda com conteúdo aqui.
 */
export function semearAgenda(
  contexto: Contexto | null,
  tarefas: TarefaOnboarding[],
  perfil: Perfil,
): boolean {
  if (agendaTemConteudo()) return false;
  const id = uid();
  const hoje = hojeISO();
  const tasks = montarDia(tarefas, perfil.pico).map((t) => ({
    id: uid(),
    title: t.titulo,
    start: hoje,
    due: null,
    time: t.hora,
    done: false,
    doneAt: null,
    quad: t.quad,
    sos: false,
    imp: t.importante,
    urg: t.urgente,
    ai: false,
  }));
  const store = {
    contexts: [{ id, name: NOME_CONTEXTO[contexto ?? "pessoal"] }],
    active: id,
    data: { [id]: { events: [], tasks } },
    daysOff: [],
    ...(perfil.completo ? { peak: picoGravado(perfil) } : {}),
    ...(perfil.dia ? { day: perfil.dia } : {}),
    updatedAt: 0,
  };
  try {
    localStorage.setItem(CHAVE_AGENDA, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/**
 * Refazer as perguntas pelo perfil da agenda: troca só o pico e o dia da agenda deste aparelho. O
 * carimbo novo faz a mudança subir para a nuvem quando a agenda abrir (no Pro). Sem agenda aqui,
 * não faz nada: a agenda adota o que ficou em `smartdayz:onboarding`.
 */
export function gravarPerfilNaAgenda(perfil: Perfil) {
  try {
    const bruto = localStorage.getItem(CHAVE_AGENDA);
    if (!bruto) return;
    const store = JSON.parse(bruto) as Record<string, unknown>;
    store.peak = picoGravado(perfil);
    // null é o "Não sei" do perfil da agenda
    store.day = perfil.dia;
    store.updatedAt = Date.now();
    localStorage.setItem(CHAVE_AGENDA, JSON.stringify(store));
  } catch {
    /* store ilegível ou armazenamento bloqueado: fica o pico de antes */
  }
}
