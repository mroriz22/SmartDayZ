import Link from "next/link";
import { PaginaLegal } from "@/components/product/landing/site";
import { rota, type Lingua } from "@/lib/lingua";

/**
 * De onde vêm as afirmações do SmartDayZ (/br/estudos e /science): o que cada pesquisa mostrou, o
 * que ela não mostrou e o que é regra nossa. A conta do pico está em src/lib/product/sono.ts.
 * Antes de escrever no site que algo "funciona", a fonte precisa estar aqui.
 */

type Fonte = { autores: string; ano: number; titulo: string; onde: string; doi: string };

const FONTES = {
  roenneberg: {
    autores: "Roenneberg T. e outros",
    ano: 2007,
    titulo: "Epidemiology of the human circadian clock",
    onde: "Sleep Medicine Reviews, 11(6), 429–438",
    doi: "10.1016/j.smrv.2007.07.005",
  },
  ghotbi: {
    autores: "Ghotbi N. e outros",
    ano: 2020,
    titulo: "The µMCTQ: an ultra-short version of the Munich ChronoType Questionnaire",
    onde: "Journal of Biological Rhythms, 35(1), 98–110",
    doi: "10.1177/0748730419886986",
  },
  reis: {
    autores: "Reis C. e outros",
    ano: 2020,
    titulo: "Validation of the Portuguese variant of the Munich Chronotype Questionnaire (MCTQPT)",
    onde: "Frontiers in Physiology, 11, 795",
    doi: "10.3389/fphys.2020.00795",
  },
  facer: {
    autores: "Facer-Childs E. R., Boiling S., Balanos G. M.",
    ano: 2018,
    titulo: "The effects of time of day and chronotype on cognitive and physical performance in healthy volunteers",
    onde: "Sports Medicine – Open, 4, 47",
    doi: "10.1186/s40798-018-0162-z",
  },
  hilditch: {
    autores: "Hilditch C. J., McHill A. W.",
    ano: 2019,
    titulo: "Sleep inertia: current insights",
    onde: "Nature and Science of Sleep, 11, 155–165",
    doi: "10.2147/NSS.S188911",
  },
  chauhan: {
    autores: "Chauhan S. e outros",
    ano: 2025,
    titulo: "Chronotype and synchrony effects in human cognitive performance: a systematic review",
    onde: "Chronobiology International, 42(4), 463–499",
    doi: "10.1080/07420528.2025.2490495",
  },
  may: {
    autores: "May C. P., Hasher L., Healey K.",
    ano: 2023,
    titulo: "For whom (and when) the time bell tolls: chronotypes and the synchrony effect",
    onde: "Perspectives on Psychological Science, 18(6), 1520–1536",
    doi: "10.1177/17456916231178553",
  },
  wittmann: {
    autores: "Wittmann M. e outros",
    ano: 2006,
    titulo: "Social jetlag: misalignment of biological and social time",
    onde: "Chronobiology International, 23(1–2), 497–509",
    doi: "10.1080/07420520500545979",
  },
  zhu: {
    autores: "Zhu M., Yang Y., Hsee C. K.",
    ano: 2018,
    titulo: "The mere urgency effect",
    onde: "Journal of Consumer Research, 45(3), 673–690",
    doi: "10.1093/jcr/ucy008",
  },
  gollwitzer: {
    autores: "Gollwitzer P. M., Sheeran P.",
    ano: 2006,
    titulo: "Implementation intentions and goal achievement: a meta-analysis of effects and processes",
    onde: "Advances in Experimental Social Psychology, 38, 69–119",
    doi: "10.1016/S0065-2601(06)38002-1",
  },
  masicampo: {
    autores: "Masicampo E. J., Baumeister R. F.",
    ano: 2011,
    titulo: "Consider it done! Plan making can eliminate the cognitive effects of unfulfilled goals",
    onde: "Journal of Personality and Social Psychology, 101(4), 667–683",
    doi: "10.1037/a0024192",
  },
  aeon: {
    autores: "Aeon B., Faber A., Panaccio A.",
    ano: 2021,
    titulo: "Does time management work? A meta-analysis",
    onde: "PLoS ONE, 16(1), e0245066",
    doi: "10.1371/journal.pone.0245066",
  },
} satisfies Record<string, Fonte>;

type Chave = keyof typeof FONTES;
const ORDEM = Object.keys(FONTES) as Chave[];

/** Número da fonte no texto, que leva para a lista no fim da página. */
function Ref({ de, rotulo }: { de: Chave[]; rotulo: string }) {
  return (
    <span className="whitespace-nowrap text-[13px]">
      {" ["}
      {de.map((k, i) => (
        <span key={k}>
          {i ? ", " : ""}
          <a href={`#fonte-${k}`} aria-label={`${rotulo} ${ORDEM.indexOf(k) + 1}`}>
            {ORDEM.indexOf(k) + 1}
          </a>
        </span>
      ))}
      {"]"}
    </span>
  );
}

function Tabela({ cabeca, linhas }: { cabeca: string[]; linhas: string[][] }) {
  return (
    <div className="my-4 overflow-x-auto rounded-[12px] border border-line bg-white">
      <table className="w-full text-left text-[15px]">
        <thead>
          <tr className="border-b border-line text-[13px] text-navy">
            {cabeca.map((c) => (
              <th key={c} scope="col" className="px-3 py-2.5 font-semibold sm:px-4">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l[0]} className="border-b border-line last:border-0">
              {l.map((c, i) => (
                <td key={i} className={`px-3 py-2.5 align-top sm:px-4 ${i ? "" : "font-semibold text-navy"}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Fontes({ titulo, rotulo }: { titulo: string; rotulo: string }) {
  return (
    <section>
      <h2>{titulo}</h2>
      <ol className="mt-3 flex list-decimal flex-col gap-2.5 pl-5 text-[14px]">
        {ORDEM.map((k) => {
          const f = FONTES[k];
          return (
            <li key={k} id={`fonte-${k}`} className="scroll-mt-20 break-words">
              {rotulo === "source" ? f.autores.replace(" e outros", " et al.") : f.autores} ({f.ano}). {f.titulo}. {f.onde}.{" "}
              <a href={`https://doi.org/${f.doi}`} target="_blank" rel="noopener noreferrer" className="break-all">
                doi.org/{f.doi}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function EstudosPt() {
  const r = (...de: Chave[]) => <Ref de={de} rotulo="fonte" />;
  return (
    <PaginaLegal titulo="Os estudos por trás do SmartDayZ" atualizado="30 de dezembro de 2026" lingua="pt">
      <section>
        <p>
          Aqui está a pesquisa que usamos em cada parte do app: o que ela mostrou, o que ela não mostrou e o que é
          escolha nossa.
        </p>
      </section>

      <section>
        <h2>O pico de energia</h2>
        <p>
          <strong>Como o quiz calcula.</strong> Você conta a que horas dorme e acorda. O quiz acha o meio do seu sono
          nos dias livres e desconta o sono que você repõe na folga. É a medida que pesquisadores usam para saber se
          uma pessoa funciona mais cedo ou mais tarde{r("roenneberg", "ghotbi")}, e ela já foi testada em português,
          com pessoas de Portugal{r("reis")}. As perguntas foram escritas por nós: o quiz não é o questionário oficial
          desses estudos.
        </p>
        <p>
          <strong>Do sono ao horário.</strong> Um estudo mediu raciocínio e reação de 56 adultos jovens às 8h, às 14h
          e às 20h. Quem dorme e acorda cedo foi melhor logo depois de acordar. Quem dorme e acorda tarde foi melhor
          perto de 12 horas e meia depois de acordar. Na média de todos, o melhor ficou por volta de 5 a 7 horas
          depois{r("facer")}. A janela do app cobre esses horários:
        </p>
        <Tabela
          cabeca={["Meio do sono nos dias livres", "Tipo", "Janela do pico"]}
          linhas={[
            ["Antes das 4h", "Mais da manhã", "De 1 a 6 horas depois de acordar"],
            ["Entre 4h e 5h", "No meio", "De 4 a 9 horas depois de acordar"],
            ["Depois das 5h", "Mais da noite", "De 9 a 14 horas depois de acordar"],
          ]}
        />
        <p>
          Para quem é mais da manhã, a janela espera uma hora, porque a moleza de quem acabou de acordar leva pelo menos
          esse tempo para passar por completo{r("hilditch")}. Quem fica no meio não foi testado nesse estudo, então
          seguimos a média do grupo. A janela também se ajusta às horas em que você está acordado nos dias de
          compromisso.
        </p>
        <p>
          <strong>O que isso não garante.</strong> Uma revisão de 2025 olhou 64 estudos com adultos de 18 a 45 anos.
          Em 29 deles as pessoas foram melhor no próprio horário, principalmente em atenção e memória. Nos outros, essa
          diferença não apareceu{r("chauhan")}. O efeito é mais forte em quem é bem da manhã ou bem da noite{r("may")}.
        </p>
        <p>
          Por isso o pico é um ponto de partida. Se a sua experiência diz outra coisa, mude o horário no seu perfil.
        </p>
        <p>
          <strong>Jet lag social</strong> é o nome que os pesquisadores dão à diferença entre o sono dos dias de
          compromisso e o dos dias livres{r("wittmann")}. O quiz mostra a sua quando ela passa de uma hora.
        </p>
      </section>

      <section>
        <h2>Urgente e importante</h2>
        <p>
          Em cinco experimentos, as pessoas tenderam a escolher a tarefa com prazo curto mesmo quando a outra valia
          mais. Isso foi mais forte em quem se sente ocupado, e diminuiu quando a pessoa era lembrada do valor de cada
          tarefa na hora de escolher{r("zhu")}. A matriz faz as duas perguntas separadas por isso.
        </p>
        <p>
          Não encontramos estudo que tenha testado a matriz de Eisenhower em si. Ela é uma forma de organizar a
          decisão, não um método comprovado.
        </p>
      </section>

      <section>
        <h2>Marcar hora para o que importa</h2>
        <p>
          Uma análise de 94 testes mostrou que decidir quando e onde fazer algo ajuda a cumprir o que foi planejado
          {r("gollwitzer")}. Em outra série de experimentos, ter um plano específico para uma tarefa pendente fez ela
          atrapalhar menos a atividade seguinte{r("masicampo")}. Por isso a agenda pede um horário para a tarefa
          importante.
        </p>
      </section>

      <section>
        <h2>Organizar o tempo</h2>
        <p>
          Uma análise de 158 estudos, com mais de 53 mil pessoas, ligou a gestão do tempo a melhor desempenho no
          trabalho, mais bem-estar e menos sofrimento emocional{r("aeon")}. A ligação é moderada, e a maior parte dos
          estudos não prova que uma coisa causa a outra.
        </p>
      </section>

      <section>
        <h2>O que é escolha nossa</h2>
        <p>Estas regras deixam a agenda simples. Elas não saíram de nenhum estudo:</p>
        <ul>
          <li>a janela do pico ter 5 horas;</li>
          <li>uma atividade contar 2 horas no pico e 1 hora fora dele;</li>
          <li>a sugestão de no máximo 3 atividades no pico;</li>
          <li>o prazo de até dois dias contar como urgente.</li>
        </ul>
      </section>

      <section>
        <h2>O que o SmartDayZ não faz</h2>
        <p>
          O quiz não mede o seu sono e não é exame. Se você dorme mal ou vive cansado, procure um profissional de
          saúde. Os horários de sono que você responde ficam só no seu aparelho.
        </p>
        <p>
          <Link href={rota("pt", "quiz")}>Descobrir o meu pico</Link>
        </p>
      </section>

      <Fontes titulo="Fontes" rotulo="fonte" />
    </PaginaLegal>
  );
}

function EstudosEn() {
  const r = (...de: Chave[]) => <Ref de={de} rotulo="source" />;
  return (
    <PaginaLegal titulo="The studies behind SmartDayZ" atualizado="December 30, 2026" lingua="en">
      <section>
        <p>
          Here is the research we use in each part of the app: what it showed, what it didn&apos;t show, and what is our
          own choice.
        </p>
      </section>

      <section>
        <h2>Your energy peak</h2>
        <p>
          <strong>How the quiz works it out.</strong> You tell it when you sleep and wake up. The quiz finds the middle
          of your sleep on free days and takes off the sleep you catch up on. Researchers use this measure to tell
          whether a person runs earlier or later{r("roenneberg", "ghotbi")}, and it has been tested in other languages,
          such as Portuguese{r("reis")}. We wrote the questions ourselves: the quiz is not the official questionnaire from those
          studies.
        </p>
        <p>
          <strong>From sleep to a time of day.</strong> One study measured the thinking and reaction speed of 56 young
          adults at 8 AM, 2 PM and 8 PM. Early sleepers did best soon after waking up. Late sleepers did best around 12
          and a half hours after waking up. On average, the whole group did best around 5 to 7 hours after{r("facer")}. The
          app&apos;s window covers those times:
        </p>
        <Tabela
          cabeca={["Middle of sleep on free days", "Type", "Peak window"]}
          linhas={[
            ["Before 4 AM", "Leans toward mornings", "1 to 6 hours after waking up"],
            ["Between 4 and 5 AM", "In the middle", "4 to 9 hours after waking up"],
            ["After 5 AM", "Leans toward evenings", "9 to 14 hours after waking up"],
          ]}
        />
        <p>
          For people who lean toward mornings the window waits one hour, because the grogginess of waking up takes at
          least that long to clear completely{r("hilditch")}. That study didn&apos;t test people in the middle, so we
          follow the average of the group. The window also adjusts to the hours you&apos;re awake on days with a set
          wake-up time.
        </p>
        <p>
          <strong>What this doesn&apos;t guarantee.</strong> A 2025 review looked at 64 studies of adults aged 18 to 45.
          In 29 of them people did better at their own best time, mostly in attention and memory. In the others that
          difference didn&apos;t show up{r("chauhan")}. The effect is stronger in people who are clearly morning or
          evening types{r("may")}.
        </p>
        <p>
          So your peak is a starting point. If your own experience says otherwise, change the time in your profile.
        </p>
        <p>
          <strong>Social jet lag</strong> is what researchers call the gap between your sleep on set days and on free
          days{r("wittmann")}. The quiz shows yours when it&apos;s an hour or more.
        </p>
      </section>

      <section>
        <h2>Urgent and important</h2>
        <p>
          In five experiments, people tended to pick the task with the short deadline even when the other one was worth
          more. This was stronger in people who feel busy, and it shrank when they were reminded of what each task was
          worth at the moment of choosing{r("zhu")}. That&apos;s why the matrix asks the two questions separately.
        </p>
        <p>
          We found no study that tested the Eisenhower matrix itself. It&apos;s a way to organize the decision, not a
          proven method.
        </p>
      </section>

      <section>
        <h2>Setting a time for what matters</h2>
        <p>
          An analysis of 94 tests showed that deciding when and where to do something helps people follow through
          {r("gollwitzer")}. In another set of experiments, having a specific plan for an unfinished task made it get in
          the way of the next activity less{r("masicampo")}. That&apos;s why the planner asks for a time for important
          tasks.
        </p>
      </section>

      <section>
        <h2>Managing your time</h2>
        <p>
          An analysis of 158 studies with more than 53,000 people linked time management to better job performance, more
          wellbeing and less distress{r("aeon")}. The link is moderate, and most of the studies don&apos;t prove that one
          causes the other.
        </p>
      </section>

      <section>
        <h2>What is our own choice</h2>
        <p>These rules keep the planner simple. They didn&apos;t come from any study:</p>
        <ul>
          <li>the peak window lasting 5 hours;</li>
          <li>an activity counting as 2 hours in the peak and 1 hour outside it;</li>
          <li>the suggestion of at most 3 activities in the peak;</li>
          <li>a deadline within two days counting as urgent.</li>
        </ul>
      </section>

      <section>
        <h2>What SmartDayZ doesn&apos;t do</h2>
        <p>
          The quiz doesn&apos;t measure your sleep and isn&apos;t a medical test. If you sleep badly or are always tired,
          see a health professional. The sleep times you enter stay on your device only.
        </p>
        <p>
          <Link href={rota("en", "quiz")}>Find my peak</Link>
        </p>
      </section>

      <Fontes titulo="Sources" rotulo="source" />
    </PaginaLegal>
  );
}

export function Estudos({ lingua }: { lingua: Lingua }) {
  return lingua === "pt" ? <EstudosPt /> : <EstudosEn />;
}
