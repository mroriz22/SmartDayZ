# Cobrança do Pro (Stripe, em dólar)

Decisão da Wanessa em 17/12/2026: o SmartDayZ é só em inglês e cobra o Pro em USD pela Stripe.
É uma assinatura mensal no cartão (Stripe Billing). O cartão é digitado só na página da Stripe
(Checkout). A troca de cartão é pelo Customer Portal da Stripe.

Sem as chaves da Stripe no ambiente, a venda fica desligada. O botão de assinar só avisa
"Payments are being set up", sem erro. O teste grátis de 7 dias e o plano grátis seguem normais.

O Asaas só cobra em real e saiu do app. O código dele está guardado nos branches
`beta-smartdayz-asaas` e `beta-smartdayz-so-asaas`. A Quack segue só para quem já assinava por
ela (`/api/webhooks/quack`, protegido pela fábrica).

## Regras do acesso (iguais às dos outros apps)

- **Cobrança paga:** libera o Pro até o fim do período que a Stripe informa. A primeira cobrança
  conta como venda: e-mail "Pro is on", compra na Meta em USD e painel.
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
  `node --test --no-warnings scripts/testes/cobranca.test.mjs scripts/testes/stripe.test.mjs`.

## Para ligar (no painel da Stripe e no Coolify)

1. Confirmar com a Stripe que a conta Brasil cobra em USD. Se não cobrar, parar antes de publicar.
2. Na Stripe: criar o produto "SmartDayZ Pro" com preço mensal recorrente em USD e copiar o
   `price_...`.
3. Na Stripe: ativar o Customer Portal (Settings → Billing → Customer portal → salvar) com
   "atualizar forma de pagamento" ligado.
4. Na Stripe: criar o webhook `https://smartdayz.com/api/billing/webhook/stripe` com os eventos
   `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted` e `charge.refunded`,
   e copiar o segredo `whsec_...`.
5. No Coolify (app `smartdayz`): `BILLING_PROVIDER=stripe`, `STRIPE_SECRET_KEY`,
   `STRIPE_WEBHOOK_SECRET` e `STRIPE_PRICE_ID`, e publicar de novo.
6. Pôr o preço em USD em `/pricing` e na landing (hoje sem valor).
