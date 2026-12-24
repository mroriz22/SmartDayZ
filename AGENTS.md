# AGENTS.md — SaaS Factory OS

Você está operando o **template da fábrica**. Objetivo: pegar código externo (Lovable/vibecode) e deixar um SaaS **no ar** com auth, trial, paywall, cobrança e analytics — o mais rápido possível.

## Lei de ouro

1. **Nunca edite** paths em `.factory/manifest.json` → `protected`.
2. UI do produto só em `src/app/(product)`, `src/components/product`, `src/lib/product`.
3. Acesso/billing **só** via `@/factory` (`RequireAccess`, `useAccess`, `trackClient`, `getSessionAccess`).
4. Pagamento do Pro: camada neutra `src/lib/billing` (núcleo + um provedor por arquivo). A versão em inglês (raiz) é grátis e não oferece o Pro (decisão da Wanessa, 24/12/2026): o interruptor é `src/lib/billing/oferta.ts`, que religa a oferta quando `BILLING_PROVIDER` tiver um provedor (Stripe, PR #9). Não pôr `TRIAL_DAYS=0`. A versão BR (`/br`) cobra em real pelo Asaas (conta da Wanessa, `provedores/asaas.ts`, `BILLING_PROVIDER_BR=asaas`, preço em `src/lib/billing/preco-br.ts`; ver `docs/cobranca.md`). A Quack saiu do código em 24/12/2026, sem nenhum assinante; as colunas `quack_*` do banco ficaram e guardam o aviso e o pedido do provedor atual. Sem MP/Supabase Auth no runtime; provedor só dentro de `src/lib/billing` (sem SDK, sem checkout próprio).
5. Webhook, cobrança ou estorno no provedor de pagamento: só com o OK da Wanessa.
6. Secrets (chave do Asaas, Coolify token, `whsec_`) **não** commitam.

## Duas versões: inglês e BR

O site em inglês fica na raiz (`/`, `/app`, `/pricing`...) e a versão BR em `/br` (`/br/app`, `/br/precos`...). Rotas e língua: `src/lib/lingua.ts`. A agenda BR (`public/agenda-br.html`) **não é editada à mão**: o build gera a partir de `public/agenda.html` com o dicionário `scripts/agenda-br/dicionario.txt`. Mudou um texto da agenda? Rode `node scripts/agenda-br.mjs --conferir` e ponha o par novo no dicionário. Detalhes em `docs/versao-br.md`.

## Pipeline (use na ordem)

Leia `scripts/ship.md`. Resumo:

| Step | Ação |
|------|------|
| 1 | `./scripts/new-saas.sh <slug> "<Name>"` |
| 2 | `node scripts/import-external.mjs <pasta\|zip>` |
| 3 | Ler `.factory/import-report.md` e reescrever auth/billing |
| 4 | `pnpm install && pnpm db:push` |
| 5 | Cobrança (`docs/cobranca.md`) |
| 6 | Coolify (`scripts/coolify.md`) — **confirmar user antes de criar em prod** |
| 7 | `./scripts/smoke-factory.sh` |
| 8 | Ping `saas-control` ingest |

## API que o produto usa (não reinventar)

```ts
import {
  RequireAccess,   // server layout wrapper
  useAccess,       // client hook
  trackClient,     // client analytics
  getSessionAccess,
  factoryConfig,
  analytics,
} from "@/factory";
```

- Login: `/login` (Better Auth)
- Paywall: `/paywall`
- Webhook: `POST /api/billing/webhook/asaas`
- Me: `GET /api/factory/me`

## Reescritas típicas (externo → factory)

| Externo | Factory |
|---------|---------|
| Clerk / Supabase Auth / NextAuth | Better Auth + `useAccess` / `getSessionAccess` |
| Stripe Checkout | `src/lib/billing` (ver `docs/cobranca.md`) |
| `middleware` auth | `RequireAccess` no layout `(product)` |
| Prisma client próprio | Drizzle `db()` + schema factory (ou schema product separado **sem** duplicar user) |
| Firebase | remover |

## Definition of Done

- build green
- trial no signup
- paywall sem access
- aviso de cobrança paga → active
- evento no control plane
- HTTPS no domínio

## Next.js

Leia docs em `node_modules/next/dist/docs/` se algo de App Router divergir do treino.

## Componentes de interação (ui-sdk)

A pergunta frequente da landing (`src/components/product/landing/secoes.tsx`, `Duvidas`) usa o Accordion do `@ui-sdk/react` (sem estilo; a aparência continua nas classes do app). Antes de criar ou mexer em janela, menu, lista que abre, abas, acordeão ou dica, leia `node_modules/@ui-sdk/react/docs/llms.txt`. Nada abre por cima de um Dialog via `createPortal` para `document.body` nem `fixed` com z-index: o resto da página fica inerte enquanto a janela está aberta.
