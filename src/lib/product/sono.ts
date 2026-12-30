import type { Pico, RespostaDia } from "./matriz";

/**
 * O pico de energia pelos horários de sono (passo 1 do onboarding, /quiz e /br/quiz).
 *
 * As perguntas são de fato (que horas dorme, que horas acorda), com palavras nossas. A conta é a
 * publicada para o cronotipo: o meio do sono nos dias livres, descontado o sono reposto na folga
 * (MSFsc: Roenneberg e outros, 2007, doi 10.1016/j.smrv.2007.07.005). O tipo sai dos cortes de
 * 4h e 5h, e o pico, de quantas horas depois de acordar cada grupo rendeu melhor no estudo de
 * Facer-Childs, Boiling e Balanos, 2018, doi 10.1186/s40798-018-0162-z:
 *   cedo   raciocínio e reação logo ao acordar (0,2 h e 0 h)
 *   todos  raciocínio 4,9 h e reação 7,4 h depois de acordar
 *   tarde  raciocínio e reação 12,6 h depois de acordar
 * O estudo não testou quem fica no meio (entre 4h e 5h): para eles vale a média do grupo todo.
 * As fontes e os limites, em português claro, estão em /br/estudos e /science
 * (src/lib/product/estudos.ts): mudou a conta aqui, muda lá.
 */

/** Horas do relógio, de meia em meia: 23.5 é 23h30. `null` é o que ainda não foi respondido. */
export type RespostaSono = {
  /** Dias da semana com hora para acordar (trabalho, aula, compromisso), de 0 a 7. */
  dias: number | null;
  dormeCompromisso: number | null;
  acordaCompromisso: number | null;
  dormeLivre: number | null;
  acordaLivre: number | null;
  /** Nos dias livres, acorda com despertador (ou alguém chama)? */
  despertador: boolean | null;
};

export const SONO_VAZIO: RespostaSono = {
  dias: null,
  dormeCompromisso: null,
  acordaCompromisso: null,
  dormeLivre: null,
  acordaLivre: null,
  despertador: null,
};

export type TipoSono = "cedo" | "meio" | "tarde";

export type LeituraSono = {
  tipo: TipoSono;
  /** Meio do sono nos dias livres, já corrigido (MSFsc), em horas do relógio; pode ser negativo (antes da meia-noite). */
  meio: number;
  /** O sono reposto na folga entrou na conta (a pessoa dorme mais nos dias livres). */
  corrigido: boolean;
  /** Quantas horas o sono da folga fica mais tarde (+) ou mais cedo (-) que o dos outros dias; null sem os dois tipos de dia. */
  diferenca: number | null;
  despertador: boolean;
  pico: Pico;
  dia: Exclude<RespostaDia, string>;
};

/** Por que ainda não dá para calcular. */
export type FaltaSono =
  | "respostas" // falta responder
  | "sem-folga" // 7 dias com hora para acordar: a conta precisa de um dia livre
  | "duracao" // menos de 3 h ou mais de 14 h de sono: horário trocado
  | "fora"; // meio do sono fora da faixa dos estudos (trabalho em turnos)

/** Cortes do estudo de 2018: "early" abaixo de 4h e "late" acima de 5h. */
const CORTE_CEDO = 4;
const CORTE_TARDE = 5;

/** Fora disso (meio do sono antes das 23h ou depois das 11h) os estudos não ajudam. */
const MEIO_MIN = -1;
const MEIO_MAX = 11;

/**
 * Onde a janela de 5 horas começa, em horas depois de acordar. A janela contém o melhor horário
 * medido para cada grupo; para quem é da manhã ela espera 1 h, por causa da moleza do despertar
 * (Hilditch e McHill, 2019, doi 10.2147/NSS.S188911).
 */
const COMECO_DO_PICO: Record<TipoSono, number> = { cedo: 1, meio: 4, tarde: 9 };
const HORAS_PICO = 5;

const mod24 = (h: number) => ((h % 24) + 24) % 24;

export function tipoDoMeio(meio: number): TipoSono {
  if (meio < CORTE_CEDO) return "cedo";
  return meio > CORTE_TARDE ? "tarde" : "meio";
}

/** Lê as respostas e devolve o tipo, o pico e o dia, ou o motivo de ainda não dar. */
export function lerSono(r: RespostaSono | null | undefined): LeituraSono | FaltaSono {
  if (!r || r.dias === null) return "respostas";
  if (r.dias >= 7) return "sem-folga";
  if (r.dormeLivre === null || r.acordaLivre === null || r.despertador === null) return "respostas";
  const temCompromisso = r.dias > 0;
  if (temCompromisso && (r.dormeCompromisso === null || r.acordaCompromisso === null)) return "respostas";

  const sonoLivre = mod24(r.acordaLivre - r.dormeLivre);
  const sonoComp = temCompromisso ? mod24(r.acordaCompromisso! - r.dormeCompromisso!) : sonoLivre;
  if ([sonoLivre, sonoComp].some((h) => h < 3 || h > 14)) return "duracao";

  const media = (sonoComp * r.dias + sonoLivre * (7 - r.dias)) / 7;
  const meioLivre = r.dormeLivre + sonoLivre / 2;
  // quem dorme mais na folga está repondo sono: a correção tira metade do que passou da média
  const repoe = sonoLivre > media;
  const corrigido = repoe ? meioLivre - (sonoLivre - media) / 2 : meioLivre;
  // relógio de -6h (18h da véspera) a 18h, para 23h30 virar -0,5
  const meio = mod24(corrigido + 6) - 6;
  if (meio < MEIO_MIN || meio > MEIO_MAX) return "fora";

  const tipo = tipoDoMeio(meio);
  const diferenca = temCompromisso
    ? mod24(meioLivre - (r.dormeCompromisso! + sonoComp / 2) + 12) - 12
    : null;

  // o dia da pessoa é o dos compromissos, que é quando a agenda aperta
  const dorme = temCompromisso ? r.dormeCompromisso! : r.dormeLivre;
  const acorda = temCompromisso ? r.acordaCompromisso! : r.acordaLivre;
  const acordaCorpo = meio + media / 2;
  return {
    tipo,
    meio,
    corrigido: repoe,
    diferenca,
    despertador: r.despertador,
    pico: janelaDoPico(acordaCorpo + COMECO_DO_PICO[tipo], acorda, dorme),
    dia: { comeca: Math.floor(acorda), termina: Math.ceil(dorme) % 24 },
  };
}

/** Cinco horas a partir do começo, em horas cheias, dentro do tempo em que a pessoa está acordada. */
function janelaDoPico(comeco: number, acorda: number, dorme: number): Pico {
  const de = Math.ceil(acorda);
  const ate = Math.floor(dorme <= acorda ? dorme + 24 : dorme);
  const horas = Math.max(1, Math.min(HORAS_PICO, ate - de));
  // o começo pode cair "ontem" ou "amanhã" em relação ao dia: vale o mais perto dele
  const meioDoDia = (de + ate) / 2;
  const perto = [0, 24, -24]
    .map((k) => Math.round(comeco) + k)
    .reduce((m, x) => (Math.abs(x + horas / 2 - meioDoDia) < Math.abs(m + horas / 2 - meioDoDia) ? x : m));
  const inicio = Math.min(ate - horas, Math.max(de, perto));
  const volta = inicio >= 24 ? 24 : inicio < 0 ? -24 : 0;
  return { inicio: inicio - volta, fim: inicio - volta + horas };
}
