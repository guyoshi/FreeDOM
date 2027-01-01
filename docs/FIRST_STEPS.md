# Primeiros passos orgânicos

Descobertas N01–N08 ensinadas pela situação, no espírito do Grande Platô: observar, experimentar, ver a consequência. Sem tutorial obrigatório, sem seta permanente, sem bloquear menu, ordem ou exploração. Ação feita fora de ordem conta; descoberta aprendida nunca repete a pista.

- O estado vive no save (`firstSteps.learnt`, dia de cada descoberta) e sobrevive a recarregar; save antigo semeia o que já foi feito (coleção, bancada, plantação, casa).
- Sugestões não modais aparecem no HUD; uma bolinha vermelha destaca o próximo controle (morador, + Nova ordem, ação, Inventário, Construir). Um recurso no mapa mantém o contorno existente. Se uma ordem realmente pedir uma ferramenta disponível no Inventário, a pista prioriza esse item: Inventário → ferramenta → Pegar na mão → morador; na Mochila, selecione a ferramenta e use Entregar. A indicação desaparece ao resolver a falta. Dicas de descoberta nas opções desliga todos esses sinais; nenhum menu é bloqueado.
- Pedidos de troca dos moradores só entram no meio do caminho, depois de N01–N04: selecionar, ordenar, mochila e madeira/pedra. Antes disso não aparecem nem são criados; save antigo com pedido aberto espera a introdução.
- N01 selecionar morador; N02 primeira ordem de verdade concluída (posse de
  item, passeio e lanche autônomo não contam); N03 abrir mochila/inventário
  ou transferir; N04 madeira e pedra, qualquer ordem e fonte; N05 bancada
  construída **e** fabricação efetiva nela (tábua comprada não conta);
  N06 plantar, regar (à mão ou pela chuva) **e** colher maduro, em qualquer
  ordem; N07 comer ou descansar, por ordem ou por conta própria; N08
  descobrir o crescimento (Marcos) **e** a primeira casa pronta, com a
  celebração existente de quem ganha casa. As partes de N05/N06/N08 vivem
  no save (`firstSteps.parts`) e sobrevivem a recarregar.
- Configuração opcional em `settings.firstSteps`: `enabled:false` desliga; `wood`, `stone`, `bench`, `made`, `house` trocam os ids convencionais (`madeira`, `pedra`, `bancada`, `tabua`).
- Núcleo puro em `packages/core/first-steps.ts`; o jogo alimenta com o que já aconteceu e registra `first-step.N0x` no log da run.

## Kit inicial e concessões de marco

- Jogo novo começa só com o machado no Meu Inventário e o armazém vazio.
- A semente inicial vem do morador que já estava na ilha: depois da conversa
  de apresentação ele entrega a dele, uma vez só, e qual semente varia com
  quem é (`settings.start.seedGift.byResident`, com `fallback`). Com o
  Conélio, o coelho, é cenoura. Quem nunca conversar não fica travado: a
  Loja continua vendendo semente do Marco 1.
- Cama, mesa, cadeira e baú chegam no Marco 2, "Um teto", quando a primeira
  casa fica pronta (`grants` no marco, concedido uma vez só e listado na
  notícia do marco).
- Save antigo não perde item nenhum e não recebe nada retroativo: quem já
  conversou não ganha semente atrasada e marco já alcançado não concede de
  novo. Recarregar nunca duplica. Concessão com inventário cheio cai no
  armazém; com os dois cheios, ainda guarda no inventário, nunca some.
- Mecanismo genérico em `packages/core/starter-kit.ts` (schema em
  `settings.start.seedGift` e `grants` de `settings.milestones`); testes em
  `tests/starter-kit.test.ts`.

## Fila de tarefas e coleta por área

- `settings.tasks` (schema em `packages/core/duties.ts`) configura a fila: `base`
  (espaços iniciais), `buildings` (ex.: primeira `bancada` → 3), `milestone`
  (`from`, `slots`) e `continuous` (coleta ao redor liberada com a construção
  indicada). Sem o bloco, o jogo mantém a fila cheia (3) desde o início. Bônus
  individual (Trabalhador nato) soma por cima; o modo teste (`open`) mostra tudo;
  save antigo preserva tarefas acima do limite novo.
- Depois da primeira coleta (`firstSteps.parts.gathered`), a pista sugere marcar
  uma área (`area`); fazer uma ordem de área (`parts.areaOrdered`) encerra a pista
  e ela não repete. Coleta por área ocupa um espaço; coleta ao redor é contínua.
- Função pura `residentTaskSlots` e o teste `tests/task-slots.test.ts`; na ilha,
  `tests/early-progression.test.ts`.
- Integração com a Jornada da Ilha: a aba Descobertas mostra os Primeiros passos
  com nome e ícone leves (`FIRST_STEP_NAMES` + `FIRST_STEP_HINTS`), mais
  "Agora podemos fabricar!" (primeira bancada) e "Coleta por área" (primeira
  ordem por área). A aba Marcos lista, em "Desbloqueia", a fila ganha no marco
  configurado (`settings.tasks.milestone`), ex.: "Tarefas: Fila com 3 espaços".
