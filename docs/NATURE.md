# Natureza — ninhos, colmeias e formigueiros

Regras da engine (`packages/core/nature.ts`), configuradas por jogo em `settings.nature`.

## Colmeias

- Colmeia **pendura na árvore**, na copa, deslocada da célula do tronco. Nunca nasce no chão ao lado da árvore. Saves antigos com colmeia ao lado são levantados pra árvore ao carregar.
- Colmeia desenha **sempre na frente da copa**, virada pro jogador: arte pendurada (`dy`) tem faixa própria de desenho acima das copas, mesmo quando a árvore é da camada de cima. Nunca fica escondida atrás das folhas.
- Colher mel com a colmeia na árvore: as abelhas vão atrás do morador, picam, e depois **voltam pra colmeia**. Ela enche de novo no dia seguinte, até o limite de colheitas da configuração; aí as abelhas desistem e outra colmeia aparece depois do prazo de retorno.
- Derrubar a árvore: a colmeia cai no chão com o mel que tinha, as abelhas vão atrás de quem derrubou e depois **vão embora pra sempre**, porque não têm mais colmeia pra voltar.
- Pegar o mel da colmeia caída: ela **nunca mais tem mel**. Fica seca no chão e desaparece depois de um tempão (7 dias do jogo).

## Formigueiros

- Os pontinhos são formigas andando ao redor do monte: cada uma tem a sua trilha curta e vai e volta nela de forma contínua, desacelerando ao virar, sem pular de um lugar para outro. Formigueiro grande tem mais formigas e trilhas um pouco mais longas que o pequeno.
- Antes da tempestade elas voltam pelo mesmo caminho até o buraco e somem lá dentro; depois saem de novo pelo mesmo caminho.

## Bichinhos (abelhas, borboletas, caranguejos, gaivotas)

Regras da engine (`packages/core/wildlife.ts`), configuradas por jogo em `settings.wildlife`. Cada bichinho tem autonomia individual: tempos, rotas e destinos próprios, sorteados de forma estável pela casa dele, então olhar pra longe e voltar não muda o que ele estava fazendo, e nenhum grupo se move em sincronia.

- **Abelhas:** cada uma tem órbita própria ao redor da colmeia (velocidade, sentido e raio). Em cada ciclo ela pode só circular, visitar uma flor ou visitar duas, com durações próprias de voo e pouso.
- **Borboletas:** cores fortes e padrões repintados por código na própria arte, pixel a pixel, estável por borboleta: azul morpho, laranja monarca, magenta, violeta, verde-esmeralda, amarelo-sol e outras, com pintas, faixas, borda, degradê ou olhos. O contorno escuro e o sombreado da arte ficam; a cor da asa muda de verdade, não é um `tint` multiplicado por cima. Sem configuração, a engine usa a paleta padrão de borboleta; um jogo pode definir `colors` próprios (asa, destaque e padrão) em qualquer bichinho. O ritmo de voo e pouso muda por ciclo, com pausas longas ocasionais.
- **Caranguejos:** andam pela areia, cavam um buraco com partículas de areia, afundam, ficam enterrados um tempo e surgem em outro ponto da areia próxima, também com partículas. Cada trecho tem duração própria.
- **Gaivotas:** descansam tempos diferentes, voam por rotas curvas próprias até outro lugar de pouso, às vezes sobre a água, em alturas diferentes, e pousam lá em vez de voltar sempre ao mesmo ponto.
