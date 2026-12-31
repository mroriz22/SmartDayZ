import Link from "next/link";
import { PaginaLegal } from "@/components/product/landing/site";
import { metaPublica } from "@/lib/seo";

export const metadata = metaPublica("pt", "privacidade", {
  title: "Política de privacidade · SmartDayZ",
  description:
    "Que dados o SmartDayZ guarda, para quê, por quanto tempo, com quem compartilha e como exercer seus direitos pela LGPD.",
});

const CONTATO = "lab2appz.contato@gmail.com";

export default function PrivacidadePage() {
  return (
    <PaginaLegal
      titulo="Política de privacidade"
      atualizado="31 de dezembro de 2026"
      lingua="pt"
    >
      <section>
        <p>
          Esta política explica como o SmartDayZ, produto da Lab2AppZ, trata os
          seus dados pessoais, seguindo a Lei Geral de Proteção de Dados (Lei
          13.709/2018, a LGPD). A controladora dos dados é 62.561.177 WANESSA MOURA RIBEIRO, microempreendedora individual inscrita no CNPJ 62.561.177/0001-14, com sede em Lins, São Paulo, que mantém
          a Lab2AppZ e responde pelos dados pelo contato <a href={`mailto:${CONTATO}`}>{CONTATO}</a>.
        </p>
        <p>
          Como agente de tratamento de pequeno porte, a controladora não indica
          encarregado de dados (Resolução CD/ANPD nº 2/2022). O canal para
          falar sobre os seus dados é o mesmo e-mail: {CONTATO}.
        </p>
      </section>

      <section>
        <h2>1. Que dados guardamos</h2>
        <ul>
          <li>
            <strong>Conta:</strong> nome, e-mail, senha protegida por
            criptografia e os registros de sessão (data de acesso, endereço IP e
            navegador).
          </li>
          <li>
            <strong>Uso do app:</strong> tarefas, agendas, pico de energia,
            respostas do questionário inicial e as preferências que você salva,
            como o nome da cidade que você escolhe para saber dos feriados
            (não pedimos a localização do aparelho), além de eventos simples de
            uso (por exemplo, que uma tela foi aberta). Os horários de sono que
            você responde no questionário ficam só no seu aparelho: a agenda
            guarda o resultado (o pico e as horas em que seu dia começa e
            termina).
          </li>
          <li>
            <strong>Lembretes, se você ligar:</strong> o endereço de aviso que o
            navegador cria para o aparelho e os horários dos próximos 30 dias. O
            que você escreveu fica no aparelho. No Pro, o título vai junto, para
            um aparelho avisar do que você marcou em outro. Cada horário é
            apagado quando o aviso sai, e desligar o lembrete apaga os que
            faltam.
          </li>
          <li>
            <strong>Cópia da agenda:</strong> o arquivo ou o texto que você
            guarda pelo app é feito no seu aparelho e não passa pelo nosso
            servidor. Fica onde você puser. Quando você traz uma cópia de
            volta, a agenda que estava no aparelho fica guardada nele por 7
            dias, para dar para desfazer. No Pro, a agenda trazida também vai
            para a sua conta.
          </li>
          <li>
            <strong>Pagamento, quando houver:</strong> status da assinatura,
            plano e datas de cobrança, informados pelo Asaas, o nosso provedor de
            pagamento. Os dados do cartão são digitados só na página do Asaas e
            nunca passam pelo SmartDayZ.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Para que usamos</h2>
        <ul>
          <li>
            Criar e manter sua conta e, no Pro, deixar sua agenda sincronizada
            entre aparelhos (execução do contrato).
          </li>
          <li>
            Liberar o teste grátis e a assinatura e cuidar da cobrança (execução
            do contrato).
          </li>
          <li>
            Gerar as sugestões de IA que você pede, com base nas tarefas do dia
            (execução do contrato).
          </li>
          <li>
            Entender o uso do app para corrigir erros e melhorar o produto
            (legítimo interesse).
          </li>
          <li>
            Saber quais anúncios e canais trazem gente para o SmartDayZ
            (legítimo interesse).
          </li>
          <li>
            Responder seus pedidos de suporte e cumprir obrigações legais, como
            guardar registros fiscais.
          </li>
        </ul>
        <p>
          Não vendemos seus dados e não usamos o conteúdo das suas tarefas para
          publicidade.
        </p>
      </section>

      <section>
        <h2>3. Por quanto tempo</h2>
        <ul>
          <li>
            Dados da conta e da agenda: enquanto a conta existir. Ao apagar a
            conta, são removidos em até 30 dias.
          </li>
          <li>
            Registros de acesso: 6 meses, como pede o Marco Civil da Internet.
          </li>
          <li>
            Registros de pagamento: pelo prazo exigido pela legislação fiscal,
            em geral 5 anos.
          </li>
          <li>
            Cópias de segurança são sobrescritas no ciclo normal de backup.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Com quem compartilhamos</h2>
        <p>
          Só com os serviços necessários para o SmartDayZ funcionar e com os
          que medem os nossos anúncios:
        </p>
        <ul>
          <li>
            <strong>Hospedagem:</strong> os servidores e o banco de dados onde o
            app e a sua agenda ficam guardados.
          </li>
          <li>
            <strong>E-mail:</strong> o serviço que envia mensagens de acesso,
            avisos da conta e respostas de suporte.
          </li>
          <li>
            <strong>Lembretes:</strong> quem entrega é o serviço de avisos do seu
            navegador (Google, Apple, Mozilla ou Microsoft). O conteúdo vai
            cifrado, e só o seu aparelho consegue ler.
          </li>
          <li>
            <strong>Pagamento:</strong> o Asaas, que processa a assinatura quando
            você assina (asaas.com).
          </li>
          <li>
            <strong>IA:</strong> quando você pede uma sugestão, o texto das
            tarefas envolvidas é enviado ao provedor de IA (Anthropic, do Claude) só
            para gerar a resposta.
          </li>
          <li>
            <strong>Medição de anúncios:</strong> a Meta (Facebook e Instagram)
            e o Google recebem que houve uma visita a uma página pública, um
            cadastro ou um clique para assinar. Quando você assina, o nosso
            servidor avisa a Meta da compra, com o valor e o seu e-mail
            embaralhado (um código que não dá para converter de volta no
            e-mail). Nunca recebem suas tarefas nem sua agenda.
          </li>
        </ul>
        <p>
          Também podemos compartilhar dados quando uma autoridade exigir por
          lei. Alguns desses serviços podem guardar dados fora do Brasil, sempre
          com as garantias previstas na LGPD.
        </p>
      </section>

      <section>
        <h2>5. Seus direitos</h2>
        <p>Pela LGPD, você pode pedir a qualquer momento:</p>
        <ul>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos ou desatualizados;</li>
          <li>
            exportação dos seus dados em formato aberto (portabilidade). A
            agenda você mesmo exporta, no botão Cópia e exportar do app, com ou
            sem conta;
          </li>
          <li>
            exclusão da conta e dos dados, salvo o que a lei obriga a guardar;
          </li>
          <li>
            informação sobre com quem compartilhamos e revogação do
            consentimento, quando ele for a base.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Como pedir</h2>
        <p>
          Escreva para <a href={`mailto:${CONTATO}`}>{CONTATO}</a> a partir do
          e-mail da sua conta, dizendo o que precisa. A gente responde em até 15
          dias. Se não ficar satisfeito com a resposta, você também pode
          procurar a Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </section>

      <section>
        <h2>7. Segurança e cookies</h2>
        <p>
          O acesso ao app usa conexão criptografada (HTTPS) e senhas guardadas
          com criptografia. O app instalado no celular guarda uma cópia da
          agenda no próprio aparelho para funcionar sem internet.
        </p>
        <p>
          Além dos cookies necessários para manter você conectado, as páginas
          públicas (apresentação, planos, termos, esta política, questionário
          inicial e login) e o cadastro usam cookies de medição da Meta e do
          Google. Eles servem para sabermos quais anúncios e canais trazem gente
          que realmente usa o SmartDayZ, e não são usados para montar perfil de
          consumo seu. Dentro do app, as telas que você abre não são enviadas:
          a Meta e o Google só ficam sabendo que uma conta foi criada ou que
          alguém clicou para assinar. Você pode bloquear essa medição no seu
          navegador ou com um bloqueador de anúncios, sem perder nada do app.
        </p>
        <p>
          Um contador nosso, que não é da Meta nem do Google, registra por quais
          páginas públicas e etapas do cadastro a visita passou, quanto tempo
          ficou em cada uma e se apareceu algum erro na tela. Ele usa um número
          aleatório guardado num cookie, não guarda o seu IP e não lê o que você
          digita: do formulário, só o nome do campo (por exemplo,
          &quot;e-mail&quot;). Serve para descobrirmos em que ponto a página
          confunde e quem desiste, e fica no painel interno da Lab2AppZ. Dentro
          do app ele também não recebe as telas que você abre: além do
          cadastro e do clique para assinar, conta só o toque em Guardar
          sozinho, na cópia da agenda.
        </p>
        <p>
          Um cookie nosso guarda, por 90 dias, só de onde veio a sua primeira
          visita (por exemplo, um link do Instagram ou uma busca no Google).
          Quando você cria a conta, essa informação e a resposta opcional de
          como conheceu o SmartDayZ ficam registradas com o cadastro, para
          sabermos quais caminhos trazem gente. Ela não é enviada para a Meta
          nem para o Google.
        </p>
      </section>

      <section>
        <h2>8. Mudanças nesta política</h2>
        <p>
          Quando esta política mudar, a data no topo é atualizada e mudanças
          importantes são avisadas no app ou por e-mail. O uso do SmartDayZ
          também segue os <Link href="/br/termos">Termos de uso</Link>.
        </p>
      </section>
    </PaginaLegal>
  );
}
