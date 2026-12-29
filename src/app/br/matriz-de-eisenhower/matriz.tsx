"use client";

import { useEffect, useState } from "react";

/** A matriz de digitar. O texto fica só no navegador da pessoa (localStorage) e nunca vai para o servidor. */
const ESPACOS = [
  {
    id: "fazer",
    nome: "Fazer agora",
    entra: "Urgente e importante",
    exemplo: "A proposta que vence amanhã",
    cor: "var(--color-orange)",
  },
  {
    id: "planejar",
    nome: "Planejar",
    entra: "Importante, sem urgência",
    exemplo: "Marcar o exame de rotina",
    cor: "var(--color-navy)",
  },
  {
    id: "delegar",
    nome: "Delegar ou negociar",
    entra: "Urgente, não importante",
    exemplo: "Uma ligação que outra pessoa pode atender",
    cor: "#7a88a8",
  },
  {
    id: "reavaliar",
    nome: "Reavaliar",
    entra: "Nem urgente, nem importante",
    exemplo: "A reunião que ninguém sabe por que existe",
    cor: "#c5ccd8",
  },
] as const;

type Textos = Partial<Record<(typeof ESPACOS)[number]["id"], string>>;
const GUARDADO = "smartdayz:matriz-de-eisenhower";

export function Matriz() {
  const [textos, setTextos] = useState<Textos>({});

  useEffect(() => {
    try {
      const salvo: unknown = JSON.parse(localStorage.getItem(GUARDADO) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- o texto salvo só existe no navegador
      if (salvo && typeof salvo === "object") setTextos(salvo as Textos);
    } catch {
      /* navegador sem armazenamento: a matriz funciona, só não guarda */
    }
  }, []);

  function escrever(id: (typeof ESPACOS)[number]["id"], texto: string) {
    const novo = { ...textos, [id]: texto };
    setTextos(novo);
    try {
      localStorage.setItem(GUARDADO, JSON.stringify(novo));
    } catch {
      /* idem */
    }
  }

  return (
    <section className="mz" aria-label="Matriz de Eisenhower para preencher">
      {ESPACOS.map((e) => (
        <div key={e.id} className="mz-q" style={{ "--mz": e.cor } as React.CSSProperties}>
          <label htmlFor={`mz-${e.id}`}>
            <b>{e.nome}</b>
            <small>{e.entra}</small>
          </label>
          <small className="mz-exemplo" id={`mz-${e.id}-ex`}>
            Exemplo: {e.exemplo}
          </small>
          <textarea
            id={`mz-${e.id}`}
            aria-describedby={`mz-${e.id}-ex`}
            value={textos[e.id] ?? ""}
            onChange={(ev) => escrever(e.id, ev.target.value)}
            rows={4}
          />
          {/* no papel sai o texto inteiro: a caixa de digitar cortaria o que não cabe nela */}
          <div className="mz-papel" aria-hidden="true">
            {textos[e.id]}
          </div>
        </div>
      ))}
      <div className="mz-acoes">
        <button type="button" className="pg-btn" onClick={() => window.print()}>
          Imprimir ou salvar em PDF
        </button>
      </div>
    </section>
  );
}
