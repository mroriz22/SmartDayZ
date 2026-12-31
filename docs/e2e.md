# Teste de ponta a ponta (Playwright)

Fica em `e2e/` e roda no navegador, em duas telas: celular (390 px) e computador (1440 px).

| Arquivo | O que confere |
|---------|---------------|
| `e2e/paginas.spec.ts` | Home, pricing, login, cadastro, esqueci a senha, termos, privacidade e quiz abrem em inglês, sem preço em reais, sem erro no navegador e sem passar da largura da tela. A chamada da home leva ao quiz. Os endereços antigos em português levam à versão BR e o rodapé leva a ela. A página 404 aparece. |
| `e2e/jornada.spec.ts` | Home → quiz → "Try Pro" → cadastro → agenda com a tarefa do quiz → tarefa nova urgente e importante → matriz com as duas em "Do now" → compromisso de hoje → tarefa feita → a mesma conta em outro aparelho vê tudo → janela da conta com o teste do Pro → apagar a conta com DELETE → a conta apagada não entra mais. E o caminho grátis: quiz → "Start for free" → agenda sem conta. |
| `e2e/senha.spec.ts` | Esqueci a senha → o e-mail chega em inglês, com a marca e o link → senha nova → o link não vale de novo → a senha antiga não entra → a nova entra. Os limites: o 4º pedido do mesmo e-mail na hora e o 11º do mesmo IP têm a mesma resposta e não mandam e-mail. Usa uma caixa de e-mail falsa e só roda com `E2E_SMTP_PORT`. |
| `e2e/repeticao.spec.ts` | Tarefa todo dia: a lista mostra só a de hoje, cada dia da semana já tem a sua, recarregar não duplica, marcar hoje não mexe em amanhã, editar "daqui em diante" muda os próximos e deixa hoje como estava, editar "só este dia" não mexe nos outros, mudar a repetição vale daqui em diante, apagar só um dia não volta e apagar daqui em diante para a série na véspera. Compromisso de segunda a sexta: só em dias úteis e com etiqueta; criado num sábado, começa na segunda; o `.ics` leva uma regra por série a partir do primeiro dia de verdade; apagar do primeiro dia em diante tira a série inteira; o relatório não trata o dia da rotina como prazo. Roda sem conta. |
| `e2e/pico.spec.ts` | O pico pelo sono: o quiz BR do sono ao pico e o mesmo pico na agenda, sem os horários de sono irem junto; quem não tem folga escolhe o horário; o perfil da agenda mostra o horário médio, refaz as perguntas e ajusta na mão; o perfil antigo continua valendo. A conta é testada em `scripts/testes/sono.test.mjs`. |
| `e2e/limites.spec.ts` | IA do Pro com um modelo falso no formato da Anthropic (`E2E_IA_PORT`): a resposta aparece na agenda (pedida ao `claude-haiku-5-5` com esforço baixo), o 61º pedido do mês volta 429 com o dia em que a cota volta, resposta vazia e recusa do modelo viram aviso em inglês e o modelo travado termina em "AI took too long" (só no computador, leva 25 s). Salvar na nuvem acima de 2 MB volta 413 e a agenda avisa. A hora em que o pico acaba já fica fora dele. |
| `e2e/br.spec.ts` | Versão BR: as páginas de `/br` abrem em português, com preço em reais e sem dólar; endereços em inglês dentro de `/br` e a 404 em português; a agenda BR (`/br/app`) abre em português, cria uma tarefa que se repete e a agenda em inglês do mesmo aparelho mostra a mesma tarefa; o cadastro pela versão BR leva à agenda BR com o teste do Pro e a cobrança em reais "em configuração"; a IA responde em português (com `E2E_IA_PORT`) e o e-mail de senha sai em português com o link de `/br/nova-senha` (com `E2E_SMTP_PORT`). |
| `e2e/feriados-br.spec.ts` | Aviso de feriados da agenda BR: escolher a cidade, o aviso uma semana antes, marcar folga (com a emenda) e passar a tarefa para o próximo dia de trabalho, "vou trabalhar" com desfazer, dia sem tarefa, trocar e tirar a cidade, desligar o aviso, "agora não", busca pelo teclado. Quem já usa a agenda não perde nada, a cidade chega no outro aparelho pela nuvem e a agenda em inglês continua sem o aviso. O relógio do navegador é posto em fevereiro de 2027. |
| `e2e/copia.spec.ts` | Cópia da agenda, em inglês e na versão BR: guardar o arquivo, perder tudo e trazer de volta; texto errado avisa e não muda nada; trocar a agenda e desfazer; o convite uma vez por mês só para quem tem o que perder; no iPhone, levar a agenda do Safari para o app instalado; arquivo com HTML escondido não roda nada; a versão grátis em inglês não fala do Pro e, na BR, "Guardar sozinho" abre a oferta. Com a conta do Pro, a cópia trazida chega ao outro aparelho. |
| `e2e/lembretes.spec.ts` | Lembrete na hora, em inglês e na versão BR: o convite liga, só o código e a hora vão ao servidor, o aviso sai na hora e uma vez só, o service worker acha o título no aparelho. Feito não avisa, a antecedência adianta, recarregar continua ligado, desligar apaga tudo. Permissão negada, iPhone fora do app e "agora não". No servidor: falha passageira tenta de novo, aparelho que saiu é esquecido, endereço que não é de aviso é recusado. No Pro, o celular avisa do que foi marcado no computador. Usa um serviço de avisos falso (`E2E_AVISOS_PORT`). |

O teste bloqueia a medição de anúncio (Meta, Google) e o contador de jornada do Lab2AppZ, para não
virar número falso no painel.

## Rodar no próprio computador ou na VPS

Precisa de um banco de teste (o teste cria e apaga contas) e das variáveis do app no ambiente ou
no `.env` (`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`...).

```bash
pnpm test:e2e:local
```

O script `scripts/e2e-local.sh` monta o app, sobe na porta 3210 mandando e-mail para a caixa falsa
(porta 2526) e pedindo a IA ao modelo falso (porta 2527) e os lembretes ao serviço de avisos falso (porta 2529), roda o Playwright e desliga o app no fim.
Cada rodada usa chaves novas no Redis (`REDIS_PREFIX` ganha um final por rodada), para os contadores
dos limites começarem do zero. `--sem-build` pula a montagem.
Argumentos a mais vão para o Playwright (ex.: `pnpm test:e2e:local --project=celular`).

Variáveis úteis:

- `E2E_CHROMIUM=/usr/bin/chromium` usa o Chromium do sistema, sem `playwright install`.
- `E2E_FOTOS=<pasta>` guarda uma foto de cada tela importante, para revisar o visual.
- `E2E_BASE_URL` aponta outro endereço já de pé (com `pnpm test:e2e`, sem subir nada).

Relatório com o rastro e a foto do passo que falhou: `pnpm exec playwright show-report e2e-relatorio`.

O teste rápido sem navegador continua em `pnpm test:smoke` (`scripts/e2e-smoke.mjs`).
