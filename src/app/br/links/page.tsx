import type { Metadata } from "next";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";

/**
 * Página de links da bio do Instagram (smartdayz.com/br/links), em português.
 * Oito blocos, sem menu, pensada para caber em duas telas do celular.
 */

export const metadata: Metadata = {
  title: "SmartDayZ: planeje seu dia com direção",
  description:
    "Organize tarefas, veja o que é urgente e o que é importante e receba sugestões de IA para planejar a rotina. A decisão final é sempre sua.",
  robots: { index: false, follow: true },
};

const CTA = "/br/quiz?utm_source=instagram&utm_medium=bio&utm_campaign=smartdayz";

const botao =
  "inline-flex w-full items-center justify-center rounded-xl bg-orange px-5 py-3.5 text-[15px] font-semibold text-navy transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy";

const partes = [
  {
    titulo: "Agenda",
    texto:
      "Compromissos e tarefas no mesmo dia, com o seu pico de energia em destaque. Ele é estimado pelos seus horários de sono.",
  },
  {
    titulo: "Prioridades",
    texto: "Matriz de Eisenhower com rótulos que se entendem: Fazer agora, Planejar, Delegar ou negociar, Reavaliar. No celular vira uma coluna só, sem quadrantes espremidos.",
  },
  {
    titulo: "Sugestões de IA",
    texto:
      "No Pro, a IA escreve a resposta da tarefa travada e deixa uma dica lendo o seu dia. Ela não mexe na agenda: a decisão continua com você.",
  },
];

const duvidas = [
  {
    pergunta: "Já tenho uma agenda. Por que mais um app?",
    resposta:
      "O SmartDayZ não substitui onde você anota. Ele liga o que você anota à decisão do que fazer primeiro. A agenda mostra quando; a matriz mostra o que merece atenção; a sugestão mostra como encaixar no dia.",
  },
  {
    pergunta: "A IA decide por mim?",
    resposta:
      "Não. No Pro, a IA escreve a resposta de uma tarefa travada quando você pede e deixa uma dica no relatório do período. Ela não move nada na sua agenda: o que entra, sai ou muda de horário é você quem decide.",
  },
];

export default function LinksBr() {
  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-5 bg-canvas px-5 pb-6 pt-6 font-display text-navy">
      {/* 1. Topo: marca e frase principal */}
      <header className="flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" width={36} height={36} />
        <span className="text-[17px] font-bold">SmartDayZ</span>
      </header>

      {/* 2. Frase e 3. botão principal, ambos na primeira tela */}
      <section className="flex flex-col gap-5">
        <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-tight">
          Seu dia,
          <br />
          com <span className="text-orange">direção</span>.
        </h1>
        <p className="text-[16px] leading-relaxed text-body">
          Organize tarefas, veja o que é urgente e o que é importante e receba sugestões de IA para planejar a rotina. A
          decisão final é sempre sua.
        </p>
        <div className="flex flex-col gap-2">
          <a href={CTA} className={botao}>
            Começar a organizar
          </a>
          <p className="text-center text-[13px] text-soft">O plano grátis não pede cartão.</p>
        </div>
      </section>

      {/* 4. Print real do app */}
      <section className="flex flex-col gap-3">
        <p className="text-[15px] font-semibold">Veja como uma tarefa vira uma prioridade clara.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/br-links/matriz.webp"
          alt="Tela do SmartDayZ: a tarefa Enviar proposta para o cliente entra na matriz e cai em Fazer agora"
          width={390}
          height={415}
          className="w-full rounded-2xl border border-line"
        />
      </section>

      {/* 5. Três partes */}
      <section className="flex flex-col gap-4">
        <h2 className="text-[22px] font-bold leading-tight">Três partes, uma rotina: registrar, decidir, organizar.</h2>
        <ul className="flex flex-col gap-2">
          {partes.map((p) => (
            <li key={p.titulo} className="border-l-2 border-orange pl-3">
              <p className="font-semibold">{p.titulo}</p>
              <p className="mt-1 text-[14px] leading-relaxed text-body">{p.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 6. Planos: preço só o que está no site */}
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="text-[20px] font-bold leading-tight">Comece grátis. A matriz inteira já está incluída.</h2>
        <p className="text-[15px] font-semibold">R$ 19,90 por mês no cartão e começa com 7 dias grátis.</p>
        <p className="text-[14px] leading-relaxed text-body">
          Você cadastra o cartão para começar, avisamos por e-mail antes da primeira cobrança e você cancela quando
          quiser, na sua conta.
        </p>
      </section>

      {/* 7. Duas dúvidas do site, com a resposta do site */}
      <section className="flex flex-col gap-3">
        <h2 className="text-[18px] font-bold">Dúvidas</h2>
        <Accordion multiple hiddenUntilFound className="border-t border-line">
          {duvidas.map((d) => (
            <AccordionItem key={d.pergunta} value={d.pergunta} className="group border-b border-line">
              <AccordionHeader>
                <AccordionTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-[17px] font-semibold text-navy hover:text-orange-text focus-visible:outline-2 focus-visible:outline-navy">
                  {d.pergunta}
                  <span aria-hidden className="text-xl font-bold leading-none text-orange">
                    <span className="group-data-open:hidden">+</span>
                    <span className="hidden group-data-open:inline">−</span>
                  </span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <p className="pb-5 text-[15px] leading-relaxed text-body">{d.resposta}</p>
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* 8. Assinatura */}
      <footer className="pt-2 text-center text-[13px] text-soft">
        <a
          href="https://www.instagram.com/wanessa.ribeiroo/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          Feito por Wanessa Ribeiro
        </a>
      </footer>
    </main>
  );
}
