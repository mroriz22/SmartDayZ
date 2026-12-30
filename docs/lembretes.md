# Lembrete na hora

Um aviso na hora de cada compromisso e tarefa, com a agenda fechada (Web Push). No ar desde 30/12/2026.

| Parte | Onde |
|---|---|
| Que avisos a agenda pede (30 dias, até 400) | bloco `<script id="lembretes">` de `public/agenda.html` |
| Sino, janela, convite e envio da lista | seção "lembrete na hora" do mesmo arquivo |
| Mostrar o aviso e abrir a agenda no dia | fim de `public/sw.js` |
| Rotas | `src/app/api/lembretes` (chave, guardar, desligar) e `src/app/api/lembretes/teste` |
| O que o servidor aceita | `src/lib/product/lembretes.ts` |
| Guardar e mandar na hora (a cada 10 segundos) | `src/lib/product/lembretes-envio.ts`, ligado em `src/instrumentation.ts` |
| Tabelas | `src/lib/product/lembretes-tabelas.ts` cria sozinho quando o servidor sobe |

## O que vai para o servidor

- **Sem o Pro:** o endereço de aviso do navegador, o código e a hora de cada item. O título fica no aparelho, no cache
  `smartdayz-lembretes`, onde o service worker o lê. Se o título vier no pedido, o servidor joga fora.
- **Com o Pro (a conta sincroniza):** a lista é da conta e leva o título, para o celular avisar do que foi marcado no computador.

A linha some quando o aviso sai. Aparelho que o navegador diz que não existe mais (404 ou 410) é apagado, e aparelho sem
conta que não abre a agenda há 90 dias também.

**Aparelho que acabou de ligar:** o Google responde 410 por até uns 10 segundos antes de aceitar o endereço novo. Quem deu
sinal há menos de 10 minutos não é apagado: o envio insiste por cerca de 18 segundos.

## Cuidados

- As chaves que assinam os avisos (VAPID) nascem na primeira vez e ficam na tabela `lembrete_chave`. Apagar essa linha derruba
  todos os aparelhos já ligados.
- O servidor manda um pedido para o endereço que o aparelho informou. Só valem os serviços de aviso dos navegadores (lista em
  `lembretes.ts`). `LEMBRETE_HOST_DE_TESTE` abre uma exceção e só existe no teste: nunca pôr em produção.
- No iPhone o aviso só funciona com o app instalado na tela inicial (iOS 16.4 ou mais novo). No computador, com o navegador aberto.
- Atraso de mais de 10 minutos (servidor parado) não avisa: um lembrete velho confunde mais do que ajuda.
