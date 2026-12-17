"use client";

import { useState } from "react";
import { ORDEM_QUADRANTES, QUADRANTES, quadrante, type QuadId } from "@/lib/product/matriz";
import { Eyebrow, SectionTitle } from "./lp-ui";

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
}: {
  titulo: string;
  ajuda: string;
  ligado: boolean;
  aoTrocar: () => void;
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
        {ligado ? "Yes" : "No"}
      </button>
    </div>
  );
}

export function ComoFunciona() {
  const [urgente, setUrgente] = useState(true);
  const [importante, setImportante] = useState(true);
  const alvo = quadrante(urgente, importante);

  return (
    <section id="como-funciona" className="scroll-mt-16 border-t border-line bg-white">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <Eyebrow>How it works</Eyebrow>
        <SectionTitle>See how a task becomes a clear priority.</SectionTitle>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-body">
          Urgent and important are different questions. Mark both, and the
          matrix shows where the task fits in your day.
        </p>

        <div className="mt-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <div className="rounded-[16px] border border-line bg-canvas p-5 sm:p-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">1 · Your task</p>
            <div className="mt-3 rounded-[12px] border border-line bg-white px-4 py-3.5">
              <p className="text-[17px] font-semibold text-navy">Send proposal to client</p>
              <p className="mt-0.5 text-sm text-body">Due: tomorrow, 12:00 PM</p>
            </div>

            <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">2 · Classify</p>
            <div className="mt-3 flex flex-col gap-2.5">
              <Alternar
                titulo="Urgent"
                ajuda="It has a close deadline or someone is waiting."
                ligado={urgente}
                aoTrocar={() => setUrgente(!urgente)}
              />
              <Alternar
                titulo="Important"
                ajuda="It affects something that matters to you."
                ligado={importante}
                aoTrocar={() => setImportante(!importante)}
              />
            </div>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-soft">3 · Where it goes</p>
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
                    <p className="text-[15px] font-semibold text-navy">{QUADRANTES[q].nome}</p>
                    <p className="mt-0.5 text-[13px] text-body">{QUADRANTES[q].regra}</p>
                    {ativo ? (
                      <p className="mt-2.5 truncate rounded-[6px] bg-orange px-2.5 py-1 text-[12px] font-semibold text-navy">
                        Send proposal
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 rounded-[14px] bg-navy p-5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-orange">Suggestion</p>
              <p className="mt-2 text-[15px] leading-relaxed">{DICA[alvo]}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-white/65">
                Based on: deadline, energy peak, and today’s appointments.
                You decide what changes.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
