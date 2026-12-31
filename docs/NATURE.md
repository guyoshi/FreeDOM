# Natureza — ninhos, colmeias e formigueiros

Regras da engine (`packages/core/nature.ts`), configuradas por jogo em `settings.nature`.

## Colmeias

- Colmeia **pendura na árvore**, na copa, deslocada da célula do tronco. Nunca nasce no chão ao lado da árvore. Saves antigos com colmeia ao lado são levantados pra árvore ao carregar.
- Colher mel com a colmeia na árvore: as abelhas vão atrás do morador, picam, e depois **voltam pra colmeia**. Ela enche de novo no dia seguinte, até o limite de colheitas da configuração; aí as abelhas desistem e outra colmeia aparece depois do prazo de retorno.
- Derrubar a árvore: a colmeia cai no chão com o mel que tinha, as abelhas vão atrás de quem derrubou e depois **vão embora pra sempre**, porque não têm mais colmeia pra voltar.
- Pegar o mel da colmeia caída: ela **nunca mais tem mel**. Fica seca no chão e desaparece depois de um tempão (7 dias do jogo).

## Formigueiros

- Os pontinhos são formigas andando ao redor do monte: cada uma tem a sua trilha curta e vai e volta nela de forma contínua, desacelerando ao virar, sem pular de um lugar para outro. Formigueiro grande tem mais formigas e trilhas um pouco mais longas que o pequeno.
- Antes da tempestade elas voltam pelo mesmo caminho até o buraco e somem lá dentro; depois saem de novo pelo mesmo caminho.
