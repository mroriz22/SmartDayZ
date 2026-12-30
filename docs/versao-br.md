# Versão BR (smartdayz.com/br)

O SmartDayZ tem duas versões no mesmo app e no mesmo banco:

| | Inglês | BR |
|---|---|---|
| Endereço | `/` | `/br` |
| Agenda | `/app` (`public/agenda.html`) | `/br/app` (`public/agenda-br.html`, gerada) |
| Preço | USD | R$ 19,90/mês (decisão da Wanessa em 18/12/2026) |
| Páginas | `/pricing`, `/login`, `/forgot-password`, `/reset-password`, `/terms`, `/privacy`, `/quiz`, `/science` | `/br/precos`, `/br/login`, `/br/esqueci-a-senha`, `/br/nova-senha`, `/br/termos`, `/br/privacidade`, `/br/quiz`, `/br/estudos` |

A conta é uma só: quem entra pela versão BR usa a mesma conta e a mesma agenda guardada (no
aparelho e na nuvem). A língua vem do endereço, não da conta.

## Onde fica cada coisa

- `src/lib/lingua.ts`: as rotas das duas versões (`rota(lingua, "app")`), a língua de um caminho e
  a página equivalente na outra versão.
- `src/app/br/`: as páginas da versão BR. A landing, o quiz, o login e as páginas de senha usam os
  mesmos componentes do inglês com `lingua="pt"`.
- O `<html lang>` é um só no layout raiz (`en`); dentro de `/br` o componente `IdiomaDaPagina` troca
  para `pt-BR` e o conteúdo fica num `<div lang="pt-BR">`.
- E-mail de senha, IA, apagar a conta e cobrança recebem `lingua: "pt"` no pedido e respondem em
  português. A cobrança da versão BR é em real, pelo Asaas (`BILLING_PROVIDER_BR`, ver
  `docs/cobranca.md`).
- `next.config.ts`: `/br/app` serve `agenda-br.html`; endereços antigos em português (`/termos`,
  `/esqueci`...) levam à versão BR.
- `public/manifest-br.webmanifest`: o app instalado pela versão BR abre em `/br/app`. O
  `public/sw.js` guarda as duas agendas para abrir sem internet.

## A agenda BR é gerada

`public/agenda-br.html` não vai para o git e não se edita à mão. `pnpm build` e `pnpm dev` rodam
`node scripts/agenda-br.mjs`, que lê `public/agenda.html` e troca cada trecho do dicionário
`scripts/agenda-br/dicionario.txt` (pares `«« en` / `«« pt`). Assim as duas agendas têm sempre as
mesmas funções.

Mudou um texto em `public/agenda.html`:

1. `node scripts/agenda-br.mjs --conferir` mostra os pares que não acham mais o inglês.
2. Atualize os dois lados desses pares, ou ponha um par novo para o texto novo.
3. `node --test --no-warnings scripts/testes/agenda-br.test.mjs` confere os pares, os ids da página,
   os scripts e a repetição em português.

Texto novo sem par aparece em inglês na versão BR até ganhar o seu.

Depois da tradução entra o aviso de feriados da cidade, que só existe na agenda BR: ver
`docs/feriados-br.md`.

## Falta

- Cobrança em real (R$ 19,90/mês, 7 dias grátis com cartão, sem Pix): próximo passo. Até lá a
  agenda BR mostra o Pro "em configuração".
- Nome da empresa, CNPJ e cidade nos termos das duas versões.
