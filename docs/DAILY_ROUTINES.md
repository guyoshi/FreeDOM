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

## Tenda e acampamento

A tenda inicial (`settings.start.shelter`) pertence ao personagem inicial.
Quando ele ganha uma casa, guarda a tenda: ela encolhe até ele e vira item na
mochila dele (`shelter.item` da construção; sem isso, o id da construção).
Save antigo sem dono na tenda inicial ganha o dono ao carregar, e quem já tem
casa guarda a tenda de pé nessa mesma carga. A tenda é de um só: só o dono
dorme nela.

Quem é aventureiro às vezes acampa fora, mesmo tendo casa: no fim da tarde
anda para longe da vila (fora do raio da rotina, por caminho real, sem fechar
a porta de ninguém), monta a tenda que leva na mochila, dorme nela, desmonta
de manhã — encolhendo até ele — e volta para a vila. Quem acampa e com que
frequência vem da ficha (`packages/core/camping.ts`): `profile.camp` (0 a 1,
chance por noite) manda quando o jogo define; sem isso, os traços decidem
(aventureira/explorador vai mais, curioso vai menos, quem não tem traço de
aventureiro nunca vai). Nenhum dado do jogo precisa mudar para existir
aventureiro. `daily.camping` ajusta `far` (distância da base; padrão: a maior
parte do raio da rotina, no mínimo 16) e `lead` (horas antes de dormir em que
a caminhada começa; padrão 2,5).

Ordem do jogador, fome/energia críticas e tempestade mandam mais que o
acampamento: a tenda é desmontada e volta para a mochila. O bloco produtivo
único do dia nunca é quebrado para acampar. A noite de acampamento vive no
save (`dailyState.camps`): recarregar no meio da noite mantém a tenda montada
e a volta de manhã.

Entrar na tenda ou na casa é preto puro em volta, sem painel, borda, sombra
ou vidro: só o nome no topo ("Tenda de X", "Casa de X") surgindo com fade,
ficando alguns segundos e sumindo com fade, sem texto permanente embaixo. O
botão Sair continua no canto; ferramentas de decorar só aparecem decorando.
Movimento reduzido mostra o nome sem animação, pelo mesmo tempo.

## Base, raio de casa e caminho pavimentado

A rotina é medida a partir da base do morador: a casa; sem casa, o abrigo
(tenda) que é dele ou o lugar onde dorme; sem isso, a fogueira; sem fogueira,
onde ele está. A barraca vale como base do mesmo jeito que a casa: o dono da
tenda tem nela o mesmo raio e o mesmo aconchego. O raio é 48 células
(`daily.routineRange`; ordem do jogador nunca entra nesse limite) e a noite
tem o próprio raio a partir do lar (`daily.nightRange`).

Caminho pavimentado até a casa dá humor: quando o dono da casa tem um caminho
(chão `caminho`/`path` ou curva de caminho pintada) ligado à porta, com pelo
menos 6 células seguidas a partir dela, o humor dele ganha +25 (causa `path`,
positiva e nunca falta; uma laje solta não conta). Vale só na casa do próprio
morador e no mapa em que ela está.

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
