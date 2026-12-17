# Teste de ponta a ponta (Playwright)

Fica em `e2e/` e roda no navegador, em duas telas: celular (390 px) e computador (1440 px).

| Arquivo | O que confere |
|---------|---------------|
| `e2e/paginas.spec.ts` | Home, pricing, login, cadastro, esqueci a senha, termos, privacidade e quiz abrem em inglês, sem preço em reais, sem erro no navegador e sem passar da largura da tela. A chamada da home leva ao quiz. Os endereços antigos em português levam aos novos. A página 404 aparece. |
| `e2e/jornada.spec.ts` | Home → quiz → "Try Pro" → cadastro → agenda com a tarefa do quiz → tarefa nova urgente e importante → matriz com as duas em "Do now" → compromisso de hoje → tarefa feita → a mesma conta em outro aparelho vê tudo → janela da conta com o teste do Pro → apagar a conta com DELETE → a conta apagada não entra mais. E o caminho grátis: quiz → "Start for free" → agenda sem conta. |
| `e2e/senha.spec.ts` | Esqueci a senha → o e-mail chega em inglês, com a marca e o link → senha nova → o link não vale de novo → a senha antiga não entra → a nova entra. Usa uma caixa de e-mail falsa e só roda com `E2E_SMTP_PORT`. |

O teste bloqueia a medição de anúncio (Meta, Google) e o contador de jornada do Lab2AppZ, para não
virar número falso no painel.

## Rodar no próprio computador ou na VPS

Precisa de um banco de teste (o teste cria e apaga contas) e das variáveis do app no ambiente ou
no `.env` (`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`...).

```bash
pnpm test:e2e:local
```

O script `scripts/e2e-local.sh` monta o app, sobe na porta 3210 mandando e-mail para a caixa falsa
(porta 2526), roda o Playwright e desliga o app no fim. `--sem-build` pula a montagem.
Argumentos a mais vão para o Playwright (ex.: `pnpm test:e2e:local --project=celular`).

Variáveis úteis:

- `E2E_CHROMIUM=/usr/bin/chromium` usa o Chromium do sistema, sem `playwright install`.
- `E2E_FOTOS=<pasta>` guarda uma foto de cada tela importante, para revisar o visual.
- `E2E_BASE_URL` aponta outro endereço já de pé (com `pnpm test:e2e`, sem subir nada).

Relatório com o rastro e a foto do passo que falhou: `pnpm exec playwright show-report e2e-relatorio`.

O teste rápido sem navegador continua em `pnpm test:smoke` (`scripts/e2e-smoke.mjs`).
