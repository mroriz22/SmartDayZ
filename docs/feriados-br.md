# Aviso de feriados da cidade (agenda BR)

A pessoa escolhe a cidade e, uma semana antes de cada feriado, a agenda pergunta: marcar folga ou
vou trabalhar. É grátis e só existe em `/br/app`. A agenda em inglês (`public/agenda.html`) não tem
nada disto e não muda.

O aviso aparece quando a pessoa abre a agenda. Não há mensagem no celular nem e-mail.

## Onde fica cada coisa

| Arquivo | O que é |
|---|---|
| `scripts/agenda-br/feriados.mjs` | Põe o aviso na agenda BR depois da tradução. Roda dentro de `scripts/agenda-br.mjs`. |
| `scripts/agenda-br/feriados/dados.json` | As datas, cada uma com a norma e o endereço de onde saiu. |
| `scripts/agenda-br/feriados/cidades.json` | Nome de todas as cidades do IBGE, por estado, para a busca. |
| `scripts/agenda-br/feriados/regras.js` | As contas: Páscoa, feriados do ano, próximo dia de trabalho, busca. |
| `scripts/agenda-br/feriados/aviso.js` e `aviso.css` | A tela, dentro do script da agenda. |

Se a agenda mudar e o trecho não achar o lugar de entrar, `node scripts/agenda-br.mjs --conferir`
falha. O build não cai: publica a agenda BR sem o aviso e escreve isso no registro.

## O que fica guardado

Um campo a mais na mesma agenda (`agenda.v3` no aparelho):

```js
feriados: { cidade: { nome, uf } | null, avisar, facultativo, convite, resp: { "2027-02-09": "folga" } }
```

Não há tabela nem coluna nova no banco. Para quem tem o Pro, o campo vai junto com a agenda que já é
guardada na nuvem. O app não pede a localização do aparelho. "Tirar a cidade", no perfil, apaga o
nome dela. A folga usa o dia de folga que a agenda já tinha (`daysOff`).

## O que é certo e o que falta conferir

O app nunca mostra como certo o que não está numa norma lida:

- **Feriado**: está na lei federal, na do estado ou na da cidade.
- **Ponto facultativo**: a prefeitura publicou o calendário daquele ano dizendo isso.
- **Ainda não conferido**: todo o resto que pode mudar o dia. O cartão diz o que se sabe (por
  exemplo, "Em 2026 foi feriado em Lins. Falta conferir o calendário de 2027 da prefeitura.").
- **Dia a confirmar**: feriado que o governo do estado costuma passar para outro dia (Acre).

`situacao` em `dados.json`: sem o campo, é certo; `aconferir`, falta conferir; `anual`, só vale no
`ano` do calendário lido; `muda`, o estado costuma mudar o dia. `facultativos` diz em que ano a
prefeitura deu ponto facultativo no Carnaval (`-47`) e em Corpus Christi (`60`). `quando` é `MM-DD` ou
o número de dias a partir da Páscoa.

Conferido em 28/12/2026: os feriados do país, os 26 estados e o DF, e 95 cidades. As outras cidades
recebem os do país e do estado, e o app diz que os da cidade ainda não foram conferidos.

A base das cidades partiu do projeto aberto `feriados-municipais-br` (github.com/phsa7, dados CC0) e
passou por conferência com as páginas das prefeituras, dos tribunais e dos diários oficiais.

## Todo ano, em dezembro e janeiro

1. Procurar o calendário novo das prefeituras (o decreto costuma sair entre novembro e janeiro) e a
   portaria do governo federal.
2. Pôr em `dados.json` o que foi publicado, com a norma e o endereço. Ponto facultativo ganha uma
   linha com o ano novo. Feriado `anual` ganha o ano novo.
3. `node --test --no-warnings scripts/testes/feriados.test.mjs` e `pnpm test:e2e:local feriados-br`.
