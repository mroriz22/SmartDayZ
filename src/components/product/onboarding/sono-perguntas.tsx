"use client";

import Link from "next/link";
import { rota, type Lingua } from "@/lib/lingua";
import { rotuloPico } from "@/lib/product/matriz";
import { lerSono, SONO_VAZIO, type FaltaSono, type LeituraSono, type RespostaSono } from "@/lib/product/sono";

/**
 * Passo 1 do onboarding: a que horas a pessoa dorme e acorda. Das respostas sai o tipo (mais da
 * manhã, no meio, mais da noite) e o pico de energia; a conta e as fontes estão em src/lib/product/sono.ts.
 */

const seletor =
  "w-full rounded-[10px] border-[1.5px] border-line bg-white px-3 py-2.5 text-[15px] font-semibold text-navy outline-none focus:border-orange";

const foco = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

/** Meias horas do dia começando em `de`, para a lista abrir perto da resposta mais comum. */
const meiasHorasDe = (de: number) => Array.from({ length: 48 }, (_, i) => (de + i / 2) % 24);
const PARA_DORMIR = meiasHorasDe(19);
const PARA_ACORDAR = meiasHorasDe(3);

/** 23.5 é 23h30 (11:30 PM). Aceita horas negativas (véspera) e quebradas. */
export function formatarRelogio(h: number, lingua: Lingua) {
  const minutos = Math.round((((h % 24) + 24) % 24) * 60) % 1440;
  const hora = Math.floor(minutos / 60);
  const min = String(minutos % 60).padStart(2, "0");
  if (lingua === "pt") return min === "00" ? `${hora}h` : `${hora}h${min}`;
  return `${hora % 12 === 0 ? 12 : hora % 12}:${min} ${hora < 12 ? "AM" : "PM"}`;
}

/** "2 horas", "1 hora e meia": a diferença arredondada de meia em meia hora. */
function duracao(h: number, lingua: Lingua) {
  const meias = Math.round(h * 2);
  const inteiras = Math.floor(meias / 2);
  const meia = meias % 2 === 1;
  if (lingua === "pt") return `${inteiras} ${inteiras === 1 ? "hora" : "horas"}${meia ? " e meia" : ""}`;
  return meia ? `${inteiras}.5 hours` : `${inteiras} ${inteiras === 1 ? "hour" : "hours"}`;
}

function textos(lingua: Lingua) {
  const h = (x: number) => formatarRelogio(x, lingua);
  if (lingua === "pt") {
    return {
      dias: "Em quantos dias da semana você tem hora para acordar?",
      diasAjuda: "Conte trabalho, aula e compromisso fixo.",
      compromisso: "Nesses dias",
      livre: "Nos dias livres",
      durmo: "Durmo às",
      acordo: "Acordo às",
      ajudaDormir: "Conte a hora em que você costuma pegar no sono, não a que deita.",
      despertador: "Nos dias livres, você acorda com despertador?",
      sim: "Sim",
      nao: "Não",
      escolher: "Trabalho em turnos ou prefiro escolher o horário",
      seuPico: "Seu pico estimado",
      falta: {
        respostas: "Responda as perguntas e o seu pico aparece aqui.",
        "sem-folga": "A conta precisa de pelo menos um dia sem hora para acordar. Se você não tem, escolha o horário no botão abaixo.",
        duracao: "Confira os horários: do jeito que estão, o sono dá menos de 3 ou mais de 14 horas.",
        fora: "Com estes horários a conta dos estudos não serve. Escolha o horário no botão abaixo.",
      } satisfies Record<FaltaSono, string>,
      tipo: { cedo: "Você é mais da manhã", meio: "Você fica no meio", tarde: "Você é mais da noite" },
      porque: (l: LeituraSono) => {
        const meio = `Nos dias livres, ${l.corrigido ? "descontado o sono que você repõe, " : ""}o meio do seu sono cai perto das ${h(Math.round(l.meio * 6) / 6)}.`;
        const estudo = {
          cedo: "Num estudo com 56 adultos jovens, gente assim teve o melhor raciocínio logo depois de acordar.",
          meio: "O estudo que usamos não testou quem fica no meio. Seguimos a média do grupo todo: de 5 a 7 horas depois de acordar.",
          tarde: "Num estudo com 56 adultos jovens, gente assim rendeu melhor perto de 12 horas e meia depois de acordar.",
        }[l.tipo];
        return `${meio} ${estudo}`;
      },
      diferenca: (d: number) =>
        `Nas folgas, o seu sono vai ${duracao(Math.abs(d), lingua)} mais ${d > 0 ? "tarde" : "cedo"} do que nos outros dias. Os pesquisadores chamam isso de jet lag social.`,
      despertadorNota: "Com despertador nos dias livres a conta fica menos certa: você pode ser mais da noite do que aparece aqui.",
      limite: "É uma estimativa, não um exame. Dá para mudar o horário no seu perfil.",
      estudos: "Ver os estudos",
      guarda: "Os horários de sono ficam só neste aparelho. A agenda guarda o pico e as horas em que o seu dia começa e termina.",
    };
  }
  return {
    dias: "How many days a week do you have to be up at a set time?",
    diasAjuda: "Count work, classes and fixed appointments.",
    compromisso: "On those days",
    livre: "On your free days",
    durmo: "I fall asleep at",
    acordo: "I wake up at",
    ajudaDormir: "Use the time you usually fall asleep, not the time you go to bed.",
    despertador: "On free days, do you wake up with an alarm?",
    sim: "Yes",
    nao: "No",
    escolher: "I work shifts, or I'd rather choose the time",
    seuPico: "Your estimated peak",
    falta: {
      respostas: "Answer the questions and your peak will appear here.",
      "sem-folga": "The math needs at least one day without a set wake-up time. If you don't have one, choose the time with the button below.",
      duracao: "Check the times: as they are, your sleep adds up to less than 3 or more than 14 hours.",
      fora: "The studies' math doesn't work with these times. Choose the time with the button below.",
    } satisfies Record<FaltaSono, string>,
    tipo: { cedo: "You lean toward mornings", meio: "You're in the middle", tarde: "You lean toward evenings" },
    porque: (l: LeituraSono) => {
      const meio = `On free days, ${l.corrigido ? "leaving out the sleep you catch up on, " : ""}the middle of your sleep falls around ${h(Math.round(l.meio * 6) / 6)}.`;
      const estudo = {
        cedo: "In a study of 56 young adults, people like you did their best thinking soon after waking up.",
        meio: "The study we use didn't test people in the middle, so we follow the average of the whole group: 5 to 7 hours after waking up.",
        tarde: "In a study of 56 young adults, people like you did best around 12 and a half hours after waking up.",
      }[l.tipo];
      return `${meio} ${estudo}`;
    },
    diferenca: (d: number) =>
      `On free days your sleep runs ${duracao(Math.abs(d), lingua)} ${d > 0 ? "later" : "earlier"} than on the others. Researchers call this social jet lag.`,
    despertadorNota: "With an alarm on free days the math is less certain: you may lean more toward evenings than this shows.",
    limite: "This is an estimate, not a test. You can change the time in your profile.",
    estudos: "See the studies",
    guarda: "Your sleep times stay on this device only. The planner keeps your peak and the hours your day starts and ends.",
  };
}

function Horarios({
  titulo,
  durmo,
  acordo,
  dorme,
  acorda,
  aoMudar,
  lingua,
}: {
  titulo: string;
  durmo: string;
  acordo: string;
  dorme: number | null;
  acorda: number | null;
  aoMudar: (parcial: { dorme?: number; acorda?: number }) => void;
  lingua: Lingua;
}) {
  const lista = (rotulo: string, valor: number | null, horas: number[], mudar: (h: number) => void) => (
    <label className="flex flex-col gap-1 text-[13px] font-medium text-navy">
      {rotulo}
      <select value={valor ?? ""} onChange={(e) => mudar(Number(e.target.value))} className={seletor}>
        <option value="" disabled>
          --
        </option>
        {horas.map((h) => (
          <option key={h} value={h}>
            {formatarRelogio(h, lingua)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <fieldset className="mt-5">
      <legend className="text-[15px] font-semibold text-navy">{titulo}</legend>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {lista(durmo, dorme, PARA_DORMIR, (h) => aoMudar({ dorme: h }))}
        {lista(acordo, acorda, PARA_ACORDAR, (h) => aoMudar({ acorda: h }))}
      </div>
    </fieldset>
  );
}

export function SonoPerguntas({
  valor,
  aoMudar,
  aoEscolherHorario,
  lingua,
}: {
  valor: RespostaSono | null;
  aoMudar: (r: RespostaSono) => void;
  aoEscolherHorario: () => void;
  lingua: Lingua;
}) {
  const x = textos(lingua);
  const r = valor ?? SONO_VAZIO;
  const mudar = (parcial: Partial<RespostaSono>) => aoMudar({ ...r, ...parcial });
  const leitura = lerSono(r);
  const botaoOpcao = (ligado: boolean) =>
    `min-h-11 rounded-[10px] border-[1.5px] text-[15px] font-semibold text-navy transition ${foco} ${
      ligado ? "border-orange bg-orange-soft" : "border-line bg-white hover:border-navy/30"
    }`;

  return (
    <>
      <div className="mt-6">
        <p id="sono-dias" className="text-[15px] font-semibold text-navy">{x.dias}</p>
        <p className="mt-0.5 text-[13px] text-body">{x.diasAjuda}</p>
        <div role="radiogroup" aria-labelledby="sono-dias" className="mt-2 grid grid-cols-8 gap-1">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={r.dias === n}
              onClick={() => mudar({ dias: n })}
              className={botaoOpcao(r.dias === n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {r.dias !== null && r.dias > 0 ? (
        <Horarios
          titulo={x.compromisso}
          durmo={x.durmo}
          acordo={x.acordo}
          dorme={r.dormeCompromisso}
          acorda={r.acordaCompromisso}
          aoMudar={(p) => mudar({ dormeCompromisso: p.dorme ?? r.dormeCompromisso, acordaCompromisso: p.acorda ?? r.acordaCompromisso })}
          lingua={lingua}
        />
      ) : null}

      {r.dias !== null && r.dias < 7 ? (
        <>
          <Horarios
            titulo={x.livre}
            durmo={x.durmo}
            acordo={x.acordo}
            dorme={r.dormeLivre}
            acorda={r.acordaLivre}
            aoMudar={(p) => mudar({ dormeLivre: p.dorme ?? r.dormeLivre, acordaLivre: p.acorda ?? r.acordaLivre })}
            lingua={lingua}
          />
          <p className="mt-1.5 text-[12px] text-body">{x.ajudaDormir}</p>
          <p id="sono-despertador" className="mt-5 text-[15px] font-semibold text-navy">{x.despertador}</p>
          <div role="radiogroup" aria-labelledby="sono-despertador" className="mt-2 grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={r.despertador === v}
                onClick={() => mudar({ despertador: v })}
                className={botaoOpcao(r.despertador === v)}
              >
                {v ? x.sim : x.nao}
              </button>
            ))}
          </div>
        </>
      ) : null}

      <div className="mt-5 rounded-[12px] bg-navy px-4 py-3.5 text-white" aria-live="polite" data-pico={typeof leitura === "string" ? "" : leitura.tipo}>
        {typeof leitura === "string" ? (
          <p className="text-[13px] leading-relaxed text-white/80">{x.falta[leitura]}</p>
        ) : (
          <>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-orange">{x.seuPico}</p>
            <p className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em]">{rotuloPico(leitura.pico, lingua)}</p>
            <p className="mt-1 text-[15px] font-semibold">{x.tipo[leitura.tipo]}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-white/80">{x.porque(leitura)}</p>
            {leitura.diferenca !== null && Math.abs(leitura.diferenca) >= 1 ? (
              <p className="mt-2 text-[13px] leading-relaxed text-white/80">{x.diferenca(leitura.diferenca)}</p>
            ) : null}
            {leitura.despertador ? (
              <p className="mt-2 text-[13px] leading-relaxed text-white/80">{x.despertadorNota}</p>
            ) : null}
            <p className="mt-2 text-[13px] leading-relaxed text-white/80">
              {x.limite}{" "}
              <Link href={rota(lingua, "estudos")} target="_blank" className={`font-semibold text-white underline underline-offset-2 ${foco}`}>
                {x.estudos}
              </Link>
            </p>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={aoEscolherHorario}
        className={`mt-2.5 min-h-11 w-full rounded-[10px] border-[1.5px] border-line bg-white px-3 py-2.5 text-sm font-semibold text-navy transition hover:border-navy/30 ${foco}`}
      >
        {x.escolher}
      </button>
      <p className="mt-2.5 text-[12px] leading-relaxed text-body">{x.guarda}</p>
    </>
  );
}
