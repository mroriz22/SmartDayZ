# Cobrança do Pro (Stripe, em dólar)

Decisão da Wanessa em 17/12/2026: o SmartDayZ é só em inglês e cobra o Pro em USD pela Stripe.
É uma assinatura mensal no cartão (Stripe Billing). O cartão é digitado só na página da Stripe
(Checkout). A troca de cartão é pelo Customer Portal da Stripe.

Versão BR (`/br`, ver `docs/versao-br.md`): cobra em real, R$ 19,90/mês (decisão da Wanessa em 18/12/2026), por outro provedor. Até ele
existir, a agenda BR pede `/api/billing/status?lingua=pt` e mostra o Pro "em configuração", sem abrir a
cobrança em dólar.

Sem as chaves da Stripe no ambiente, a venda fica desligada. O botão de assinar só avisa
"Payments are being set up", sem erro. O plano grátis segue normal (e, enquanto `TRIAL_DAYS` não
for 0, o teste antigo do cadastro também).

## Teste grátis com o cartão cadastrado antes (pedido de 17/12/2026)

"7 dias grátis, mas precisa passar o cartão antes." O teste é do Pro e começa no Checkout da Stripe:

- **Começo:** o Checkout pede o cartão sempre (`payment_method_collection=always`) e cria a
  assinatura com `trial_period_days` (`BILLING_TRIAL_DAYS`, padrão 7). Sem cartão não há teste. A
  fatura de 0 do começo libera o Pro até o fim do teste e manda o e-mail "Your SmartDayZ free trial
  has started" (data do fim, valor e como cancelar). Não conta como venda.
- **8º dia:** a Stripe cobra sozinha. Essa primeira cobrança paga é a venda (e-mail "Pro is on",
  Meta em USD e painel).
- **Aviso antes da cobrança:** o evento `customer.subscription.trial_will_end` manda o e-mail "Your
  SmartDayZ free trial ends soon". A Stripe manda esse evento **3 dias antes** do fim do teste (não
  dá para escolher 2). Quem cancelou não recebe.
- **Cancelar no teste:** o botão "Cancel trial" da conta cancela a assinatura na Stripe na hora. Não
  há cobrança e o Pro vale até o fim do teste.
- **Cartão recusado no 8º dia:** 3 dias de folga e o botão "Update card" (Customer Portal). Se a
  Stripe cobrar de novo e passar, vira a venda.
- **Um teste por pessoa:** quem já teve o teste com cartão, o teste antigo sem cartão do cadastro
  (`trialEndsAt` da fábrica) ou qualquer Pro pago assina sem teste: o Checkout cobra na hora.
- **Textos:** site, quiz, preços, termos e agenda dizem "card required" e quando cancelar sem pagar.
  O Checkout mostra ao lado do botão de pagar que a cobrança é automática no fim do teste.
- **`TRIAL_DAYS=0` no Coolify junto com as chaves:** desliga o teste antigo do cadastro (sem cartão,
  da fábrica). Sem isso, toda conta nova ganha 7 dias sem cartão e, pela regra de um teste por
  pessoa, fica sem o teste com cartão.

O Asaas só cobra em real e saiu do app. O código dele está guardado nos branches
`beta-smartdayz-asaas` e `beta-smartdayz-so-asaas`. A Quack segue só para quem já assinava por
ela (`/api/webhooks/quack`, protegido pela fábrica).

## Regras do acesso (iguais às dos outros apps)

- **Cobrança paga:** libera o Pro até o fim do período que a Stripe informa. A primeira cobrança
  paga de verdade da assinatura conta como venda: e-mail "Pro is on", compra na Meta em USD e
  painel. O começo do teste (fatura de 0) não conta.
- **Renovação recusada:** dá 3 dias de folga. Depois o acesso cai sozinho, e a conta mostra
  "Update card" (Customer Portal). Se a Stripe cobrar de novo e passar, o Pro volta.
- **Cancelar na conta:** cancela a assinatura na Stripe. O Pro segue até o fim do período pago.
- **Estorno total:** corta na hora. Estorno parcial não mexe no acesso.
- **Aviso repetido:** conta uma vez só.
- **Aviso de outro produto da mesma conta Stripe:** responde 200 sem mexer em nada (só vale
  assinatura com `metadata.app = smartdayz`).

## Onde está

- `src/lib/billing/nucleo.ts`: as regras acima, sem banco e sem rede.
- `src/lib/billing/provedores/stripe.ts`: Checkout, Customer Portal, cancelamento, conferência
  da assinatura do webhook (`Stripe-Signature`) e tradução dos eventos. É REST com fetch, sem SDK.
  Lê a fatura no formato antigo e no novo (`invoice.parent`, versão 2025 da API).
- `src/lib/billing/pro.ts`: grava no banco (entitlement da fábrica e rastro em `billing_event`).
- `src/lib/billing/ativo.ts`: lista de provedores e `BILLING_PROVIDER`.
- Rotas: `GET /api/billing/status`, `POST /api/billing/checkout`, `POST /api/billing/card`,
  `POST /api/billing/cancel` e `POST /api/billing/webhook/stripe`.
- Testes com a Stripe simulada (`scripts/testes/stripe-falso.mjs`):
  `node --test --no-warnings scripts/testes/cobranca.test.mjs scripts/testes/stripe.test.mjs scripts/testes/conta.test.mjs`.
  Cobrem o teste com cartão, a cobrança do 8º dia, cancelar no teste, cartão recusado, segundo
  teste negado e os e-mails.

## Para ligar (no painel da Stripe e no Coolify)

1. Confirmar com a Stripe que a conta Brasil cobra em USD. Se não cobrar, parar antes de publicar.
2. Na Stripe: criar o produto "SmartDayZ Pro" com preço mensal recorrente em USD e copiar o
   `price_...`.
3. Na Stripe: ativar o Customer Portal (Settings → Billing → Customer portal → salvar) com
   "atualizar forma de pagamento" ligado.
4. Na Stripe: criar o webhook `https://smartdayz.com/api/billing/webhook/stripe` com os eventos
   `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted`,
   `customer.subscription.trial_will_end` e `charge.refunded`, e copiar o segredo `whsec_...`.
5. No Coolify (app `smartdayz`): `BILLING_PROVIDER=stripe`, `STRIPE_SECRET_KEY`,
   `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` e `TRIAL_DAYS=0` (desliga o teste antigo sem cartão),
   e publicar de novo. `BILLING_TRIAL_DAYS` é opcional (padrão 7; 0 cobra na hora).
6. Testar com a chave `sk_test_` antes da de produção: assinar com o cartão de teste 4242 4242 4242
   4242, conferir o e-mail de começo do teste e usar um "test clock" da Stripe para passar o teste e
   ver a cobrança do 8º dia (e o cartão 4000 0000 0000 0341, que é recusado depois de cadastrado).
7. Pôr o preço em USD em `/pricing` e na landing (hoje sem valor; a agenda já mostra o da Stripe).
