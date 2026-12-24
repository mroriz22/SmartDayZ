# Cobrança do Pro

- **Versão BR (`/br`): ligada pelo Asaas**, em real, R$ 19,90/mês, só cartão (sem Pix), com 7 dias grátis
  e o cartão cadastrado antes. Autorizado pela Wanessa ("Sim, com o Asaas"). Conta do Asaas dela.
- **Versão em inglês: sem cobrança** até ela definir o preço em dólar. A Stripe está pronta no PR #9 e
  fica desligada (`BILLING_PROVIDER` vazio): a conta mostra "Payments are being set up" e o teste de 7
  dias sem cartão segue normal.

## Os dois testes grátis

- **Inglês:** o teste do cadastro, sem cartão, da fábrica (`TRIAL_DAYS`, hoje 7). **Não pôr
  `TRIAL_DAYS=0` enquanto o inglês não tiver cobrança:** a variável vale para as duas versões e a conta
  em inglês ficaria sem teste e sem ter como pagar.
- **BR:** o teste começa no Checkout do Asaas (`BILLING_TRIAL_DAYS`, padrão 7). O cadastro de
  `/br/login` passa por `/api/conta/cadastro`, que usa o cadastro normal e desfaz o teste sem cartão da
  conta nova. O painel da fábrica ainda recebe o evento `trial_started` desse cadastro (o gancho é
  protegido); o do teste com cartão vem com `cartao: true`.
- **Um teste por pessoa:** quem já teve qualquer um dos dois, ou já assinou, paga ao assinar. Conta
  criada antes continua como está.

## Regras do acesso

- **Começo do teste:** libera o Pro até o dia da 1ª cobrança e manda o e-mail com data, valor e como
  cancelar. Não conta como venda.
- **1ª cobrança paga:** é a venda (e-mail, Meta e painel). Cada cobrança paga estende o Pro.
- **Cobrança recusada:** 3 dias de folga e o botão de trocar o cartão. Se passar depois, o Pro volta.
- **Cancelar na conta:** apaga a assinatura no Asaas. O Pro segue até o fim do teste ou do período pago.
- **Estorno total:** corta na hora. Aviso repetido conta uma vez só. Aviso de outro app da conta: 200
  sem mexer em nada.

## Onde está

- `src/lib/billing/nucleo.ts` (regras puras), `pro.ts` (banco e e-mails), `ativo.ts` (provedores).
- Rotas: `/api/billing/{status,checkout,card,cancel}` com `lingua: "pt"` e
  `/api/billing/webhook/asaas`.
- `src/lib/billing/provedores/asaas.ts`: Checkout (só `CREDIT_CARD`, `RECURRENT`, mensal, sem
  `customer`), tradução dos avisos, cancelamento (DELETE na assinatura) e troca de cartão (a fatura
  recusada abre para pagar com outro cartão). REST com fetch, sem SDK.
- `src/lib/billing/vinculos-asaas.ts`: Checkout → conta e assinatura → conta, em `billing_event`
  (`asaas:vinculo:...`), porque a assinatura e as cobranças do Checkout chegam sem referência.
- `src/lib/billing/preco-br.ts`: o preço da versão BR (`PRO_BR_CENTAVOS`, R$ 19,90 por decisão da Wanessa em 18/12/2026). O site e o
  Checkout leem daqui: o valor muda só neste arquivo.
- `src/instrumentation.ts`: de hora em hora, o e-mail antes da 1ª cobrança (o Asaas não tem o aviso
  de fim do teste que a Stripe tem). Vai para quem tem o teste acabando nas próximas 60 horas, uma vez,
  salvo se cancelou.
- Testes com o Asaas simulado (`scripts/testes/asaas-falso.mjs`, no formato do sandbox de 18/12):
  `node --test --no-warnings scripts/testes/asaas.test.mjs`. O E2E (`scripts/e2e-local.sh`) sobe o
  Asaas falso e o `e2e/br.spec.ts` assina, recebe o aviso, libera o Pro e cancela.

Como o Asaas liga as coisas (sandbox, 18/12/2026, sessão do DashToken): o `externalReference` do
Checkout não passa para a assinatura nem para as cobranças; elas trazem `checkoutSession`. O app guarda
o Checkout ao criar e, quando a assinatura aparece, grava `smartdayz:<conta>` nela e nas cobranças
pendentes (PUT), para o roteador e os avisos seguintes. O dia da 1ª cobrança é o `dueDate` da cobrança
gerada (o `nextDueDate` da assinatura já aponta para o mês seguinte).

## Configuração

- **Coolify** (app `smartdayz`): `BILLING_PROVIDER_BR=asaas`, `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN` (o
  token do roteador). Variável nova pede deploy, não restart. Para desligar: esvaziar
  `BILLING_PROVIDER_BR` e publicar.
- **Avisos:** chegam pelo roteador único (`asaas-roteador` no repositório lab2appz, prefixo
  `smartdayz`). Não criar outro webhook na conta: o limite é 10.
- **Falta acontecer:** o primeiro cliente pagar.
