# Rotinas diárias dos moradores

A rotina é vida acontecendo, não automação. Ordem do jogador vem primeiro; fome e
energia críticas interrompem; chuva segue a ficha de cada um; lugar que ainda não
existe vira passeio; atrasou e o bloco passou, entra direto no bloco atual, sem
tentar recuperar o que perdeu.

## Bloco produtivo

Uma atividade pode ter `produce: {item, count, uses?, stockBelow?}`:

- no máximo **um bloco produtivo por morador por dia**, rendimento pequeno;
- só produz terminando a atividade num lugar real que existe no mapa;
- o resultado vai para o estoque compartilhado (armazém, ou inventário se cheio);
- `uses` é gasto do estoque; sem ingrediente, nada é produzido nem gasto;
- `stockBelow` evita empilhar: estoque cheio transforma o bloco em vida comum,
  com o rótulo de `instead`;
- humor baixo também troca o bloco produtivo por folga;
- cada produção entra no log da run como `resident.produce`, com hora do jogo;
- `uses` nunca gasta o que as receitas da fila reservaram;
- o dia já produzido e os encontros combinados vivem no save
  (`dailyState`): recarregar não repete produção nem apaga compromisso.

## Tema do dia, refeição e folga

- `theme` em atividades do mesmo período: uma escolha vale o dia inteiro e nunca
  repete o tema de ontem (ex.: dia de pesca, dia de panela).
- `meal: true`: ao se acomodar, come comida de verdade da própria mochila
  (a que não está reservada). Sem comida, nada recupera — não existe
  saciedade artificial. `rest: true` é vida comum: energia volta no banco,
  na cama e no sono, pelos sistemas de necessidade reais.
- Conversar com cenário (`chat: true`) acontece ao lado do alvo, na mesma linha,
  de perfil, com balão de pontinhos — nunca em cima nem embaixo, para os dois
  ficarem visíveis.
- Conversa entre moradores é um balão de cada vez: um fala, o balão amassa e
  some, uma pausinha, e só então o outro responde. Vale no encontro, ao cruzar,
  na briga e no evento em grupo. Todo balão do jogo surge subindo do morador
  desamassando e some amassando de volta.

Os horários, lugares, itens e personalidades são dado do jogo em `project.daily`;
a engine só conhece o tronco comum acima.

- `swim: true`: rotina de nadar planejada — por ora margem da água, peso 3× em
  onda de calor (docs/SWIMMING.md).

## Encontros combinados (RD09)

Além das conversas espontâneas ao cruzar (RD08), dois moradores livres e
com afinidade podem combinar um encontro: um único compromisso, num lugar
real que os dois alcançam dentro do raio da rotina, com aceite dos dois
(humor e sociabilidade pesam; desafeto nunca). Os dois caminham até lá e
conversam pelo sistema social existente. Ordem do jogador, necessidade
crítica, sono, chuva que a ficha evita ou o fim da janela cancela para os
dois, sem penalidade e sem recuperar depois. O compromisso persiste no
save e espera se um dos dois estiver em outro mapa; expira no dia seguinte.

## Balões e turnos de conversa

Todo balão do jogo nasce do mesmo jeito (`packages/core/balloons.ts` +
`packages/runtime-phaser/balloon-motion.css`): sobe achatado junto da cabeça,
desamassa abrindo com um leve exagero e assenta; ao sair, amassa de volta para
baixo e só some depois de amassado. Vale para ícone, pontinhos, alerta e anel
de progresso sobre a cabeça, balão de diálogo falado (origem na pontinha),
balão de falta de material, marks do Phaser e o diorama do título. Movimento
reduzido (sistema ou ajuste do jogador) desliga a animação e a espera.

Conversa entre moradores é um balão de cada vez, um depois do outro: os turnos
ambientais (conversa, encontro, cena, aceno ao cruzar, fala em encontro em
grupo e título) entram numa fila única; o próximo só sobe depois que o anterior
amassou, sumiu e passou uma pausinha. Diálogo com o jogador, necessidades,
alertas e progresso não entram nessa fila e mantêm a ordem de sempre.
