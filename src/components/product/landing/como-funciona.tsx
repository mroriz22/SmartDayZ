"use client";

import { useState } from "react";
import { ORDEM_QUADRANTES, quadrante, quadrantes, type QuadId } from "@/lib/product/matriz";
import type { Lingua } from "@/lib/lingua";
import { Eyebrow, SectionTitle } from "./lp-ui";

const DICA_PT: Record<QuadId, string> = {
  q1: "Esta entrega vence amanhã e é importante. Vale colocar no começo do seu pico de energia, antes da revisão que não tem prazo?",
  q2: "Sem prazo apertado, mas importa. Vale reservar um horário dentro do seu pico antes que vire urgência.",
  q3: "Tem prazo, mas muda pouco para você. Vale passar para alguém ou negociar a data.",
  q4: "Nem urgente, nem importante. Vale tirar da lista de hoje e liberar o pico.",
};

const TEXTO = {
  en: {
    sim: "Yes", nao: "No", olho: "How it works", titulo: "See how a task becomes a clear priority.",
    sub: "Urgent and important are different questions. Mark both, and the matrix shows where the task fits in your day.",
    passo1: "1 · Your task", tarefa: "Send proposal to client", prazo: "Due: tomorrow, 12:00 PM",
    passo2: "2 · Classify", urgente: "Urgent", urgenteAjuda: "It has a close deadline or someone is waiting.",
    importante: "Important", importanteAjuda: "It affects something that matters to you.",
    passo3: "3 · Where it goes", tarefaCurta: "Send proposal", sugestao: "Suggestion",
    base: "Based on: deadline, energy peak, and today’s appointments. You decide what changes.",
  },
  pt: {
    sim: "Sim", nao: "Não", olho: "Como funciona", titulo: "Veja como uma tarefa vira uma prioridade clara.",
    sub: "Urgente e importante são perguntas diferentes. Marque as duas e a matriz mostra onde a tarefa entra no seu dia.",
    passo1: "1 · Sua tarefa", tarefa: "Enviar proposta para o cliente", prazo: "Prazo: amanhã, 12:00",
    passo2: "2 · Classifique", urgente: "Urgente", urgenteAjuda: "Tem prazo perto ou alguém está esperando.",
    importante: "Importante", importanteAjuda: "Muda algo que importa para você.",
    passo3: "3 · Onde ela entra", tarefaCurta: "Enviar proposta", sugestao: "Sugestão",
    base: "Com base em: prazo, pico de energia e compromissos de hoje. Você decide o que muda.",
  },
} satisfies Record<Lingua, unknown>;

const DICA: Record<QuadId, string> = {
  q1: "This deliverable is due tomorrow and it matters. Should it go at the start of your energy peak, before the review with no deadline?",
  q2: "No tight deadline, but it matters. Consider blocking time inside your peak before it turns urgent.",
  q3: "It has a deadline, but it changes little for you. Consider handing it off or negotiating the date.",
  q4: "Neither urgent nor important. Consider taking it off today's list and freeing up your peak.",
};

function Alternar({
  titulo,
  ajuda,
  ligado,
  aoTrocar,
  sim,
  nao,
}: {
  titulo: string;
  ajuda: string;
  ligado: boolean;
  aoTrocar: () => void;
  sim: string;
  nao: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[12px] border border-line bg-white px-4 py-3.5">
      <div>
        <p className="font-semibold text-navy">{titulo}</p>
        <p className="mt-0.5 text-sm text-body">{ajuda}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={titulo}
        onClick={aoTrocar}
        className={`min-w-[52px] rounded-full px-3 py-1 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
          ligado ? "bg-navy text-white" : "bg-canvas text-soft ring-1 ring-line"
        }`}
      >
        {ligado ? sim : nao}
      </button>
    </div>
  );
}

export function ComoFunciona({ lingua = "en" }: { lingua?: Lingua }) {
  const t = TEXTO[lingua];
  const nomes = quadrantes(lingua);
  const dica = lingua === "pt" ? DICA_PT : DICA;
  const [urgente, setUrgente] = useState(true);
  const [importante, setImportante] = useState(true);
  const alvo = quadrante(urgente, importante);

  return (
    <section id="como-funciona" className="scroll-mt-16 border-t border-line bg-white">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>{t.olho}</Eyebrow>
        <SectionTitle>{t.titulo}</SectionTitle>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-body">{t.sub}</p>

        <div className="mt-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <div className="rounded-[16px] border border-line bg-canvas p-5 sm:p-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">{t.passo1}</p>
            <div className="mt-3 rounded-[12px] border border-line bg-white px-4 py-3.5">
              <p className="text-[17px] font-semibold text-navy">{t.tarefa}</p>
              <p className="mt-0.5 text-sm text-body">{t.prazo}</p>
            </div>

            <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">{t.passo2}</p>
            <div className="mt-3 flex flex-col gap-2.5">
              <Alternar
                titulo={t.urgente}
                ajuda={t.urgenteAjuda}
                sim={t.sim}
                nao={t.nao}
                ligado={urgente}
                aoTrocar={() => setUrgente(!urgente)}
              />
              <Alternar
                titulo={t.importante}
                ajuda={t.importanteAjuda}
                sim={t.sim}
                nao={t.nao}
                ligado={importante}
                aoTrocar={() => setImportante(!importante)}
              />
            </div>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">{t.passo3}</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5" aria-live="polite">
              {ORDEM_QUADRANTES.map((q) => {
                const ativo = q === alvo;
                return (
                  <div
                    key={q}
                    className={`min-h-[104px] rounded-[12px] border p-3.5 transition ${
                      ativo ? "border-orange bg-orange-soft" : "border-line bg-white"
                    }`}
                  >
                    <p className="text-[15px] font-semibold text-navy">{nomes[q].nome}</p>
                    <p className="mt-0.5 text-[13px] text-body">{nomes[q].regra}</p>
                    {ativo ? (
                      <p className="mt-2.5 truncate rounded-[6px] bg-orange px-2.5 py-1 text-[12px] font-semibold text-navy">
                        {t.tarefaCurta}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 rounded-[14px] bg-navy p-5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange">{t.sugestao}</p>
              <p className="mt-2 text-[15px] leading-relaxed">{dica[alvo]}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-white/65">{t.base}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
