# Cobrança do Pro (em dólar)

Estado em 18/12/2026: a versão em inglês vai cobrar em USD. O provedor ainda não foi
escolhido. A versão BR (`/br`, ver `docs/versao-br.md`) vai cobrar em real, R$ 19,90/mês (decisão da Wanessa em 18/12/2026); até ter o
provedor dela, a agenda BR pede `/api/billing/status?lingua=pt` e mostra o Pro "em configuração", sem
abrir a cobrança em dólar. Até lá a venda do Pro fica desligada (`BILLING_PROVIDER` vazio) e a conta, na agenda,
mostra "Payments are being set up". O teste grátis de 7 dias e o plano grátis seguem normais.

O Asaas só cobra em real e saiu do app. O código dele (Pix e cartão recorrente) está guardado nos
branches `beta-smartdayz-asaas` e `beta-smartdayz-so-asaas`. A Quack segue só para quem já
assinava por ela (`/api/webhooks/quack`, protegido pela fábrica).

## Como está montado

- `src/lib/billing/nucleo.ts`: regras do acesso, iguais para qualquer provedor. Cobrança paga
  libera até o fim do período. Renovação recusada dá 3 dias de folga. Estorno corta na hora.
  Assinatura encerrada mantém o que já foi pago. Aviso repetido conta uma vez só.
  Testes: `node --test --no-warnings scripts/testes/cobranca.test.mjs`.
- `src/lib/billing/provedor.ts`: o formato que o provedor cumpre e a lista `PROVEDORES`.
- `src/lib/billing/pro.ts`: grava no banco (entitlement da fábrica e rastro em `billing_event`),
  avisa a venda (e-mail, Meta, painel), estado da conta e cancelamento.
- Rotas: `GET /api/billing/status`, `POST /api/billing/checkout`, `POST /api/billing/cancel`,
  `POST /api/billing/webhook/<provedor>`.
- Agenda (`public/agenda.html`): usa só essas rotas. Não sabe qual é o provedor.

## Para ligar o provedor escolhido

1. Criar `src/lib/billing/provedores/<id>.ts` com o formato de `ProvedorDeCobranca`:
   - `linkDeAssinatura`: página hospedada do provedor, assinatura mensal no cartão em USD, com
     o id da conta do SmartDayZ no campo de referência (para o aviso voltar à conta certa);
   - `lerAviso`: confere a assinatura do webhook com o segredo e traduz os eventos para
     `pago` / `recusado` / `estornado` / `assinatura_encerrada`. Aviso de outro app: lista vazia;
   - `cancelarRenovacao` e, se houver, `linkDeTrocaDoCartao` (portal do cliente).
2. Pôr o provedor em `PROVEDORES` (`provedor.ts`) e um teste dele em `scripts/testes/`.
3. No Coolify: `BILLING_PROVIDER=<id>` e as chaves do provedor.
4. Cadastrar o webhook no painel do provedor: `https://smartdayz.com/api/billing/webhook/<id>`.
5. Pôr o preço em USD na página `/pricing`, na landing e no texto dos termos e da privacidade
   (nome do provedor, que hoje aparece como "third-party payment provider").
