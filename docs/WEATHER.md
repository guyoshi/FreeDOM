# Clima e estações

O céu de cada trecho do dia é sorteado em `packages/core/weather.ts`, a partir de
`settings.sky.weather` do projeto: `periodHours` (chuva/tempestade duram no mínimo meio dia),
`from` (primeiro dia em que pode chover) e as chances em porcentagem de `day`/`night`
(`rain`, `storm`, `cloudy`; o que sobra é céu limpo). O sorteio é puro e repetível:
mesmo projeto, dia e hora dão sempre o mesmo céu.

## Gancho de estação (preparado, desligado)

`settings.sky.weather.seasons` aceita, por id de estação do calendário
(`settings.calendar.seasons`), chances parciais que sobrescrevem `day`/`night`
enquanto aquela estação dura:

```json
"weather": {
  "periodHours": 3,
  "day":   { "rain": 20, "storm": 5 },
  "night": { "rain": 20, "storm": 5 },
  "seasons": {
    "inverno": { "day": { "rain": 45 } },
    "verao":   { "day": { "rain": 5, "storm": 0 } }
  }
}
```

- Ausente ou vazio (`{}`), que é o padrão: o clima ignora a estação e o sorteio é
  exatamente o de antes, dia a dia. Nada muda num jogo que não configurar.
- Sobrescrita é parcial: campo omitido mantém a chance base, e `day` sem `night`
  não mexe na noite.
- Estação sem entrada, ou jogo sem calendário/estações, usa as chances base.
- O jogo passa a estação do dia sorteado (inclusive na previsão de tempestade
  chegando, que já olha o dia seguinte).

## O que ainda não existe

Nenhuma estação tem clima próprio: não há onda de calor, frio, neve nem efeito
novo ligado à estação. O gancho só muda **com que frequência** o céu que já existe
(limpo, nublado, chuva, tempestade) acontece em cada estação. Programar um clima
de estação de verdade é trabalho futuro, a pedido do criador.

## Onda de calor (aplicada)

Camada sobre céu limpo, não um céu novo: chuva, tempestade ou nublado cancelam.
Padrão aprovado, configurável em `settings.sky.weather.heat` (`false` desliga):
estação `verao`/`summer`, mês do meio 8% de começar por dia, pontas 3%, duração
2–3 dias, intervalo mínimo 7 dias, no máximo 2 por verão. Sol forte das 10h às 17h.

Efeitos no sol (fora de sombra, telhado, interior e água):

- energia cai **25% mais rápido**;
- trabalho **15% mais lento**, inclusive obra;
- humor: quem tem `profile.climate: "calor"` ganha +50, `"frio"` perde 75, os
  outros perdem 25 (a rotina pode sobrescrever com `mood.heat`);
- pesca: 5h–9h e 17h–20h +5 pontos de chance e espera 10% menor; 10h–17h
  −10 pontos e espera 20% maior;
- rotina `swim: true` pesa 3× mais (ver docs/SWIMMING.md).

**Sombra:** já existia desenhada (`sunShadow`: longa a oeste de manhã, curta ao
meio-dia, longa a leste no fim do dia). Agora existe também sombra lógica barata:
prop alto (árvore/casa, arte com 2+ tiles) ou construção pronta a até 3 células
na direção do sol alivia o calor. Sem ray tracing nem grade por frame; custo é
uma varredura pequena por morador por tick. A sombra desenhada continua a mesma.

**Terra seca e planta murcha: ainda não.** Hoje não há umidade do solo no
código: regar inicia o temporizador de crescimento do estágio
(`advanceOn: regar` + `waitDays`), e acelerar esse temporizador no calor faria a
planta crescer mais rápido, o contrário de secar. "Seca 2× mais rápido" exige
estado de umidade por canteiro (molhado → seco em X, calor X/2), arte de terra
seca/molhada e de planta murcha, e regra de recuperação ao regar no dia
seguinte. Recomendação: fazer junto, como um sistema só, e murcha sem morrer —
punição recuperável. Até lá, regar cedo continua valendo pelo ritmo do dia, não
por um bônus escondido.

**Folga ao meio-dia:** já existe como bloco de rotina (`meal`/`rest` recuperam
um pouco ao se acomodar, e necessidade crítica interrompe sozinha). No calor, o
desenho é o morador preferir sombra/água nesse bloco e o jogador mandar trabalho
pesado cedo ou no fim do dia; não há trava nova.

## Céu da onda de calor e grade de iluminação

Na onda de calor o céu fica **amarelado forte** (`skyColor(..., heat)`),
mais forte no começo da tarde e sumindo até a noite; chuva e nublado cancelam
junto com a onda. Calor é **só de dia**, pelo sol do próprio projeto
(`dawn`/`dusk`): pôr do sol personalizado cedo ou override DEV de calor à
noite nunca amarelam o entardecer nem iluminam a noite — vale para o céu
(`skyColor`), para o grade e para a tremulação (`lightGrade`). Por cima da iluminação que já existia, a câmera do Phaser
ganha um grade (`lightGrade` em `packages/core/lighting.ts`, aplicado em
`map-stage.ts`):

- **Bloom seletivo fraco** à noite e no entardecer (limiar alto, só fogueira,
  lampião, vagalume e cogumelo brilhante ganham halo; de dia fica desligado
  pra pixel art continuar nítida);
- **GradientMap** com rampa por hora: noite ardósia azul-acinzentada, só
  levemente azul nas sombras e clara o bastante pra ler a ilha sem
  luminária (clareada de novo em 31/12/2026 a pedido do Gui: ambiente da
  meia-noite `#2f3d59`, grade da noite 0,26; vale no jogo e no título) e quente nas
  luzes, entardecer vermelho vivo, calor amarelo saturado;
- **Pôr do sol âmbar rosado — menos vermelho (pedido do Gui, 01/01/2027)**:
  o ambiente passa dourado → damasco → pico de terracota rosada
  (`#d99272` → `#d08a6e`; vermelho sobre azul por volta de 88, contra 168
  do pico vermelho de antes, e saturação 0,41 contra 0,76) → lilás → noite.
  O pico continua um platô (cerca de 18h54–19h33 no relógio padrão),
  segurado tempo bastante pra perceber antes da noite. Nele, os **sprites**
  — moradores, árvores, casas, barco e props em pé — caem a quase preto
  (`duskSilhouette`/`duskTints` no Phaser e `duskSpriteShade` no canvas do
  título, derivados da cor ambiente, então vale igual no jogo, no título e
  com `dawn`/`dusk` do projeto), e o que está de pé ganha **luz de cima
  vinda do lado do sol**: o canto virado para o poente fica claro e quente,
  o canto de baixo do outro lado fica preto (gradiente de quatro cantos; a
  copa e o telhado já tinham isso pelo `sunRim`, agora o corpo também). O
  **chão não** entra na silhueta: só toma o ambiente quente, e é contra ele
  que as figuras se leem. Fogo, arte acesa e lampeão na mão também ficam
  fora, como pontos de luz. O véu aditivo do poente virou uma névoa dourada
  fraca (32/16/8, era 64/14/5) e a rampa `dusk` do grade saiu do vermelho
  para o âmbar rosado (`0xd9a184` no meio-tom, era `0xe85a3c`).
  O amanhecer **não** espelha o entardecer: sobe rosa claro e dourado
  pálido, sem pico vermelho nem silhueta cheia, com rampa própria mais
  fraca no grade (`dawn` em `lightGrade`/`map-stage.ts`). Luminárias e
  fogueira já destacam como
  pontos quentes no pico (`ambientDarkness` mede luminância, não só o canal
  vermelho), sem virar noite antes da hora. Qualidade leve desliga o grade
  da câmera, mas ambiente e silhueta continuam legíveis; movimento/clima
  reduzido não muda nada aqui, porque não há flash nem piscada;
- **Ondas de calor**: o shader `heat` que já existia, agora com grade 0,55 e
  tremulação 0,30 no pico da tarde (antes 0,38/0,16), rampa amarela mais
  saturada e tinta amarela no próprio shader; desligado com movimento
  reduzido ou clima reduzido, e sempre fora da noite;
- **Normal map de teste**: um morador (o primeiro na tela) ganha normal map
  gerado do alfa do próprio sprite e `setLighting(true)` ao entardecer/noite,
  com luz quente na fogueira mais próxima, pra julgar o relevo antes de
  espalhar pros outros. Ambiente branco: longe do fogo ele não muda.

Qualidade leve desliga o grade inteiro. Nada disso muda regra de jogo.

## Noise fraco na água e no calor (aplicado)

Noise é textura viva gerada por conta, sem arte nova: manchas suaves que
derivam devagar. Entrou fraco, só apresentação (`packages/core/noise.ts`,
determinístico e testável; o shader em `packages/runtime-phaser/shaders.ts`
espelha a mesma forma):

- **Água:** brilhinhos esparsos só nas células de água do chão orgânico,
  alpha máximo 0,16, derivando no ritmo da água (fase de 800ms). Terra não
  brilha: as formas de terra são pintadas por cima. Só pedaço de chão com
  água repinta pela fase; o resto continua em cache.
- **Calor:** a tremulação da onda de calor deixou de ser faixa de seno e
  virou deslocamento por noise subindo, com tinta amarela no shader; força
  máxima 0,30 no pico da tarde, só de dia.
- **Névoa de efeito** também usa noise em vez de seno, mesmo teto de antes.

Qualidade leve e movimento/clima reduzido continuam desligando o grade da
câmera; o brilho da água é do chão e não muda regra de jogo.

## RenderTexture (ainda não) e CaptureFrame (aplicado)

- **RenderTexture** desenha uma vez numa textura e reusa: sombra parada de
  casa/árvore grande, interior parado atrás dos móveis e rastro de vagalume
  desvanecendo. Hoje o chão já faz isso em pedaços com cache
  (`ground-cache.ts`), então o ganho seria em sombra e interior, não no chão.
- **CaptureFrame** entrou como base de foto do palco: o mapa da garrafa é
  foto real do lugar (limpa de névoa e noite, X por cima) e salvar guarda uma
  miniatura do quadro visível ao lado do save, para uma tela de carregar
  futura. Detalhe em `docs/CAPTURE.md`.
## Vagalumes e pólen na GPU

Vagalumes só em noite fechada de céu limpo: não acompanham as luminárias no
entardecer. Com o pôr do sol padrão às 19h, eles só começam a aparecer às
20h12, chegam à força cheia às 21h e somem antes do amanhecer clarear (o
limiar acompanha `dawn`/`dusk` do projeto e é o mesmo na tela de título).
Chuva e tempestade apagam, e eles só voltam depois que a chuva visual
termina de sumir da tela, acendendo devagar.
O brilho é verde em camadas (halo verde fundo, luz verde viva e núcleo menta),
não amarelo.

Vagalumes e pólen são vida ambiente pura, ninguém clica, coleta ou passa na
frente deles, então na tela Phaser eles vivem em grupos `SpriteGPULayer`
(`pen.ambient` em `packages/runtime-phaser/stage-fx.ts`), povoados uma vez por
mapa e animados pelo shader: um desenho por grupo, sem trabalho por frame.
Morador, árvore, casa e tudo coletável ou clicável continua sprite normal, com
clique e profundidade próprios. Sem WebGL, os mesmos pontinhos são desenhados
à mão pelo caminho antigo.


## Chuva de estrelas (aplicada)

Noite rara de céu limpo em que estrelas cadentes caem pelo alto da tela. O sorteio é puro e repetido
(`packages/core/weather.ts`, `meteorShowerDay`): mesma semente e mesmo dia dão sempre a mesma noite.
O jogo configura em `settings.sky.weather.meteors` (`false` desliga; ausente usa os padrões aprovados):

- `chance`: chance em % por noite (padrão 6, cerca de quatro por ano);
- `from`: primeiro dia em que pode acontecer;
- `minResidents`: mínimo de moradores na ilha, sem contar o jogador (padrão 3);
- `music`: chave de `settings.musicLibrary` com a faixa do evento. Ao começar a chuva ela entra
  suave (fade-in de ~4 s), toca até o fim **sem loop**, com fade-out lento nos últimos ~10 s, e
  não repete na mesma noite. Ela fura o silêncio da noite de propósito (a música normal continua
  desligada até de manhã, com os grilos). Se o céu fechar ou amanhecer antes do fim, ela sai com
  fade lento, sem cortar. Sem `music`, nada muda. Volume segue Configurações → Música e a pausa
  do tempo pausa a faixa junto.

A chuva só aparece em **céu limpo e à noite**; chuva, nuvem ou dia cancelam. O jogo expõe `game.meteorShower`.

- **Tela Phaser (`runtime-phaser/stage-fx.ts`, `SkyScene.meteorsOn`)**: cada estrela nasce
  (`meteorFlight` em `core/weather.ts`, puro e testável) com o **ponto de pouso já escolhido na
  parte de baixo da tela** e cai em diagonal até exatamente ele — nunca some por fade no ar.
  Halo aditivo em camadas (cauda larga e suave, núcleo brilhante, cabeça com halo) mais o filtro
  de brilho (glow) do próprio Phaser sobre a camada quando há WebGL; sem WebGL, o halo em camadas
  é a reserva e o visual continua. Brilhinhos saem da cabeça e da cauda durante a queda,
  diminuindo e apagando conforme a estrela desce. Ao tocar o chão: **clarão curto, anel luminoso
  abrindo no solo e faíscas da cor da estrela**, depois some. Cores variadas na paleta
  `METEOR_COLORS` com pesos (branco à frente, depois azul, dourado, rosa, lilás e verde-água) e,
  de vez em quando, uma estrela maior e mais luminosa. Teto de 16 estrelas ao mesmo tempo
  (`METEOR_CAP`); movimento/clima reduzido: menos estrelas e sem o clarão extra do pouso. Desligar
  a chuva só para de nascer estrela nova: as que já caem pousam. O título usa o mesmo voo, halo,
  brilhinhos e impacto (docs/TITLE.md).
- **Na água (`studio/particles.ts`, `drawWater`)**: algumas estrelas que caem na água deixam a mesma
  ondinha da chuva, agora na cor da estrela, com um brilho curto.
- **Luz e moradores**: a chuva **ilumina a noite de verdade** — o ambiente sobe em todos os
  canais (`meteorAmbient`, não é só esfriar a cor) e o bloom da câmera sobe junto
  (`lightGrade(..., {meteors:true})`, só com a noite fechada). Quem está parado e sem tarefa
  olha para cima. Nada muda na coleta normal nem nas regras. **Só à noite, sempre**: inclusive
  com o override DEV de estrelas ligado, de dia não cai estrela nenhuma.

## Arco-íris depois da chuva (aplicado)

Depois de uma chuva de dia, em cerca de **1 fim de chuva em 3** (`RAINBOW_CHANCE=33`,
`rainbowAfterRain` em `packages/core/weather.ts`, mesmo sorteio repetível do clima), a tela mostra um
arco-íris dissolvido no céu, de ponta a ponta da tela: dezenas de arcos finos com as cores
interpoladas e alpha que some nas duas bordas da faixa (mais um arco secundário quase apagado, cores
invertidas), geometria compartilhada em `packages/core/rainbow.ts` entre a tela Phaser
(`SkyScene.rainbow`) e o título. Acende devagar, fica alguns segundos e some. Só de dia e só ao
terminar a chuva; nova chuva cancela. As gotas que a árvore molhada solta depois da chuva nascem na
parte de baixo da copa do próprio sprite (máscara alfa da arte, em cache), nunca dos cantos vazios
do retângulo da árvore. O amanhecer tem identidade própria — rosa claro e dourado pálido, sem o
vermelho vivo do entardecer (que também ficou um pouco mais suave) — e a noite fechada é um pouco
mais clara, ainda ardósia e só levemente azul.

## Raio e trovão (aplicado)

Toda trovoada segue o mesmo plano puro e testável (`lightningPlan` em
`packages/core/lightning.ts`): **clarão garantido em dois pulsos primeiro, e o
trovão só 650–1300 ms depois** — na tempestade ambiente, no raio que derruba
árvore e no passo `weather.lightning` das receitas. A tela Phaser é resolvida
**a cada quadro** (`startStorm` recebe um getter, nunca a referência capturada
quando a chuva começou, que era o que deixava só o som sem piscar); sem tela
naquele quadro, o clarão cai no canvas de reserva, ainda antes do som.

Em cerca de **1 trovoada ambiente em 3**, o raio é **desenhado caindo dentro
da vista**, perto de onde o jogador está olhando (`SkyScene.bolt`, o mesmo
desenho serrilhado `boltPoints` do raio que derruba árvore, com garfos e
cintilação), sem derrubar nada. Clima/movimento reduzido: sem clarão e sem
raio desenhado; o trovão continua atrasado do mesmo jeito, e a árvore do raio
continua caindo.

O raio não é um sprite seco: ele é pintado em **camadas transparentes**
(`BOLT_LAYERS`/`boltRibbon` em `packages/core/lightning.ts`), da mais larga e
quase invisível até o núcleo branco, com **pontas pontudas** nas duas
extremidades e nos garfos — sem borda visível onde ele termina. Nas telas
Phaser (`SkyScene.bolt` e o passo `weather.lightning`) o **glow do Phaser**
(`filters.internal.addGlow`, o mesmo das estrelas cadentes) derrete o resto
da borda; sem WebGL, as camadas carregam sozinhas. O raio que derruba árvore
usa o mesmo desenho pela caneta.

**Na tempestade nenhuma partícula sobe:** esporos, pétalas, sementes de
dente-de-leão, fumaça de chaminé, brasas da fogueira, névoa da cachoeira,
vapor de panela e poeira dos passos ficam no chão ou são empurrados de lado
pelo vento e pela chuva (`risingParticlesAllowed` em
`packages/studio/particles.ts`); semente e pena já no ar quando a tempestade
chega descem, nunca sobem. Chuva comum mantém o comportamento de antes.

## Luz do sol baixo, sombras e nuvens (aplicado)

- **Filete quente do sol baixo (amanhecer e pôr do sol):** `sunRim(hour,{sun,sky})` em
  `packages/core/lighting.ts` diz de que lado o sol baixo bate (+1 leste/à direita de manhã, −1
  oeste/à esquerda à tarde) e com que força: forte da hora dourada ao pico vermelho, zero ao
  meio-dia e à noite, quase nada em chuva e nada em tempestade. Na tela Phaser (`map-stage.ts`) o
  filete usa o mesmo tint em gradiente da copa, agora colocado no lado iluminado: a copa e o
  telhado (`dusk:'roof'`, peça do telhado marcada em `house-art.ts`) guardam luz morna no canto do
  sol enquanto o resto cai na silhueta; em pleno dia sobra só uma divisão morna/fria bem suave.
  Objetos comuns não acendem e nada vira contorno neon. Viaja junto com `lightGrade(hour,{sun,sky})`
  em `LightGrade.rim`.
- **Sombras solares:** a sombra que gira com o sol agora cresce com a altura aparente do objeto
  (árvore baixa fica curta, árvore alta vai mais longe, com teto de 2,4×), e continua curta ao
  meio-dia. A sombra lógica do calor não mudou.
- **Sombras de contato:** uma sombra curta e suave junto ao pé de árvores, rochas, construções e
  móveis (props de pé com 2+ células, fora da água) aparece sempre, por baixo da sombra do sol.
- **Sombras de nuvens:** `cloudShade(hour,sky,sun)` dá a força (nublado 0,5, chuva 0,75, tempestade
  1; zero em céu limpo e à noite; fraquinha com sol baixo). A tela Phaser desenha uma máscara macia
  de manchas irregulares (várias bolhas sobrepostas, nunca um círculo), presa ao mundo,
  multiplicada por cima do chão e dos objetos e abaixo da névoa e da noite; anda com o vento
  compartilhado (docs/WIND.md). Não aparece em interior, na travessia nem na qualidade leve.
- **Calor da fogueira:** moradores e objetos pequenos perto do fogo pegam o tom morno que já
  existia (`warmth`); árvore fica de fora para não pintar copa inteira de laranja — o halo
  aditivo do fogo já ilumina a copa.
- **Feixe de farol (ligado):** um prop do pacote pode pedir um feixe giratório noturno com
  `beam:{radius,periodMs,color}` (schema em `packages/core/tileset-pack.ts`). A camada de ar
  (`studio/particles.ts`) desenha uma haste macia girando com o relógio de apresentação, ancorada
  no topo do prop, **só onde cai em água ou areia** e sob a mesma regra de névoa do resto da camada;
  acende e apaga junto com `lampLevel`. A ilha usa no farol da ponta norte (base em 84,12; luz
  morna de raio 5 e feixe de raio 8 a cada 11 s). `beamSweep(nowMs,{periodMs})` em
  `core/lighting.ts` continua sendo o cálculo puro do ângulo.

## Água e costa (aplicado)

O mar e os rios ganham vida própria, sempre em cima do que já existia (água e terra continuam
separadas no cache; as máscaras de profundidade, rio, praia e maré são as de antes; nada mexe em
colisão, pesca, maré ou regras). Tudo é **opt-in**: `settings.sea` no projeto
(`caustics`, `crystal`, `lakeMist`, `surf`, `bioluminescence`). Sem esse bloco, o mar fica exatamente como era.
Código: `packages/core/sea.ts` (números puros) e `packages/core/noise.ts` (`waterCaustic`); desenho em
`runtime-phaser/pack-ground.ts`, `runtime-phaser/ground-cache.ts` e `studio/particles.ts`
(`drawWater`), com a casa em `studio/canvas.ts` e a ligação em `studio/sim-view.ts`.

- **Cáusticas e transparência:** manchas suaves e esparsas (`waterCaustic`, fase de 800 ms) só nas
  águas rasas (profundidade 0–2 do mar, e no rio), com opacidade bem abaixo dos sprites; desenhadas
  na camada da água, então a terra as cobre. A cor base do mar não muda.
- **Mar excepcionalmente cristalino:** em cerca de **1 dia em 8** (12 %, a partir do dia 2) o mar
  fica especial: o véu azul do raso afina (alpha da sombra de profundidade −30 %), os brilhos e as
  cáusticas ficam mais presentes. Determinístico por dia (`crystalDay`/`crystalLook`), só com sol e
  céu limpo, entra depois do amanhecer e sai antes do anoitecer; sem evento econômico nem pesca
  diferente. O estado entra na chave da água (`ground-cache`), então só a água é repintada quando
  ele muda.
- **Reflexos:** nada de espelho. Props altos junto à margem deixam manchas muito suaves da própria
  cor média (calculada uma vez por arte) na água logo à frente, balançando de leve; casas à beira
  d'água deixam uma mancha escura curta, célula a célula onde há água. Lampião e fogueira refletem
  como rastros curtos e quebrados só nas células de água vizinhas. O brilho de sol do dia é o glint
  que já existia (mais forte no mar cristalino). Nada de luz de janela ou porta.
- **Correnteza, espuma e obstáculos:** as ondas, folhas na correnteza e espuma da praia continuam;
  a água que toca pedra, poste ou prop **realmente dentro dela** ganha um arco de espuma suave onde
  se encontram (`wetTaken`: junco na margem, pedra ou árvore da beira não contam), e ondas baixas
  ficam um pouco mais densas e fortes com a ressaca. **Revisão do criador (31/12/2026):** ondas
  baixas, folhas e manchas de reflexo só são desenhadas quando o desenho inteiro cabe na água
  (centro e pontas em célula molhada) — antes a onda vizinha à margem vazava para a lama/areia e o
  reflexo encostava no barranco.
- **Linha d'água (props afundados):** o véu azul da linha d'água (naufrágio, poste) agora vale só
  para prop **de pé** com a raiz na água (`!ground && !over && !float && !walk`); antes ele também
  cobria a vitória-régia e a ninfeia-florida, que ficavam com uma caixa azul-escura embaixo.
- **Ressaca marítima:** em chuva (fraca) e tempestade (cheia) a rebentação fica mais intensa:
  espuma segmentada mais alta na areia, borrifos acima da crista e ondas mais fortes. Entra e sai
  suave (a meta `surfTarget` é amaciada em ~2,5 s no emissor). Não muda colisão, maré, detritos nem
  contagens da pesca.
- **Bolhas e respingos:** grupos pequenos e esparsos de bolhas subindo e estourando em qualquer água;
  os respingos de entrar/sair da água e a espuma da cascata seguem os de antes.
- **Poças:** cada poça ganhou um brilho curto e discreto; o enchimento e a secagem não mudaram.
- **Barco:** esteira em V e espuma atrás de embarcação **que realmente se move** (na ilha, os barcos
  ficam parados, então a esteira fica dormente); some ~2 s depois de parar.
- **Névoa localizada nos lagos:** em cerca de **1 manhã calma em 2** (45 %), só com céu limpo, os
  lagos (`lago`/`lagoa`) ganham manchas esfumaçadas suaves sobre a superfície, que somem conforme a
  manhã avança e se desfazem assim que o vento compartilhado passa de `liftWind` (0,35). Não sai em
  oceanos, rios, chuva, tempestade ou interior.
- **Lua cheia:** o brilho de luar nos rios e lagos que já existia continua, e a água costeira rasa
  ganhou ondas luminosas suaves e esparsas com luar. Mesmo calendário de sempre.
- **Água luminescente:** em noite fechada e céu limpo, a água rasa junto à margem acende em
  ciano/verde-água (`bioluminescenceLevel` em `core/sea.ts`, desenho em `drawWater`): manchas
  que respiram e ondinhas luminosas esparsas, só no mar perto da areia, nunca de dia, no
  entardecer, sob nuvem ou chuva. Faz parte do vestido do mar (`settings.sea`); desliga com
  `bioluminescence:false` ou regula com `{strength}`. No título ela acende forte na noite do
  ciclo (docs/TITLE.md).
- **Chuva de estrelas:** revisada — as ondulações coloridas continuam presas às células de água e o
  vento novo não as desvia (só a inclinação da chuva e os elementos voadores seguem o vento).

## Ajustes da revisão do criador (31/12/2026) — névoa e grama

- **Copa na névoa com transição suave** (`studio/canvas.ts`, `emit`): a árvore na frente da névoa
  continua dividida em base (sob a névoa) e copa (por cima), mas a copa não termina mais em corte
  reto: as últimas ~1,2 célula da copa são desenhadas em quatro faixas com alpha decrescente
  (0,78 → 0,50 → 0,28 → 0,12), então ela dissolve na neblina. Só árvores na frente da névoa recebem
  as faixas; o resto fica como era.
- **Emenda entre gramas mais suave** (`runtime-phaser/pack-ground.ts`, `feather`): o aro das formas
  de terreno passou de 4 traços (até 0,44 célula) para 9 traços finos que completam uma curva suave
  até 0,66 célula, com o alpha acumulado calculado passo a passo. Vale para todo material de chão em
  forma orgânica (grama ↔ grama clara, areia, terra), o que suaviza a passagem entre os dois verdes.

## Partículas e vegetação (Fase D — parte aplicada)

Sempre em cima do vento compartilhado (docs/WIND.md); nada aqui cria item, recurso ou regra.

- **Pétalas por espécie:** a pétala que cai de uma árvore florida usa a cor média da própria arte
  daquela espécie (`averageColour` em `studio/particles.ts`), calculada uma vez e guardada — nunca
  mais um rosa fixo para todas. Folhas e pétalas seguem o vento de antes.
- **Natureza acompanha a velocidade, amortecida:** no rápido e no muito rápido os moradores e o
  relógio aceleram 3,75×/10×, e a natureza vai junto pela raiz quadrada — cerca de **1,9×/3,2×**
  (`natureSpeedFactor` em `studio/particles.ts`): borboletas, abelhas, gaivotas, passarinhos,
  folhas, pétalas, pólen, formigas, vagalumes e água. Só o relógio visual avança mais; nenhuma
  partícula nasce a mais, então o custo por quadro é o mesmo. A chuva cai só um pouco mais
  rápido (até 1,5×, `rainSpeedFactor`), sem ficar mais densa. Áudio, câmera, UI, balões,
  diálogo, loading e clarão do relâmpago não aceleram; movimento reduzido e qualidade leve
  mantêm a natureza a 1×.
- **Folhas em rajadas raras:** cada árvore solta folhas só em cerca de 20% do seu próprio ciclo
  (`leafBurst` em `studio/particles.ts`): uma rajada curta de duas folhas, de uns 4 a 6 segundos,
  e depois uma pausa de 14 a 22 segundos sem soltar nada. As fases diferem por árvore, então a
  qualquer momento só umas 20% das árvores estão soltando — nunca a mata inteira ao mesmo tempo.
  Pétalas de árvore florida continuam caindo como antes; chuva continua apagando as folhas.
- **Orvalho:** `dewLevel(hour,sun)` em `core/weather.ts` diz quanto orvalho há (forte ao amanhecer,
  some conforme a manhã esquenta; chuva lava, nublado mantém mais suave). A camada de ar desenha
  pontinhos claros e trêmulos em parte da grama e das flores (`AirState.dew`, vindo do jogo).
- **Tufos de algodão vegetal:** em áreas vegetadas (`sway` ou flores de chão), com brisa e sem
  chuva, um tufo claro sobe e viaja no vento de vez em quando. Nada de cultivo nem item.
- **Grãos de areia:** na areia, bem raros, baixos e pequenos, com intensidade proporcional ao vento
  compartilhado e variação individual; nunca tempestade de areia, nunca cobrindo coleta.
- **Pegadas na areia:** quem anda sobre material `:areia` deixa pegadas alternadas (esquerda/direita,
  viradas para onde anda) que duram ~16 s na areia seca e ~2,8 s na beira da água, com respingo
  ao andar na margem. Valem em toda qualidade — inclusive a leve, que pula o resto da camada
  ambiente — e também nas telas sem a lista do mundo Phaser (título e reserva 2D), onde a
  caneta desenha a pegada em vez de listá-la. A pegada nasce onde o pé acabou de estar, nunca adiante de quem anda. Grama não guarda pegada (lá é a trilha abaixo).
- **Penas:** agora e então uma pena se solta de um passarinho ou gaivota visível e cai balançando
  até sumir; é só visual (não é item, não duplica o recurso pena).
- **Dentes-de-leão:** os 10 pés decorativos que a ilha já tinha (arte existente
  `flores-decorativas:dente-de-leao`) ganharam a regra `seeds` em `settings.particles`: quem passa
  perto (andando) solta sementes, que sobem um pouco e seguem o vento + turbulência, com espera de
  14 s por pé. Não é coletável, não vira cultivo; o resto dos dentes-de-leão (sem regra) fica como
  era.
- **Trilha na grama:** em `studio/canvas.ts`, quem caminha deixa impulsos curtos (um a cada ~110 ms,
  guardados por menos de um segundo, no máximo 48 por mapa) que empurram a grama e os arbustos
  `sway` para o lado oposto e vão soltando até voltar ao repouso. Sem objeto físico por folha, sem
  rastro permanente, sem mudar velocidade.
- **Revisado e já existia:** pólen (camada GPU e à mão), esporos só perto de cogumelos configurados,
  vagalumes só em noite fechada de céu limpo (chuva apaga), brasas e fumaça de fogueira acesa,
  empurrão de grama/arbusto por quem passa, balanço de árvores no vento do céu.
- **Limpeza de área com flores decorativas (Fase D, 2ª parte):** `economy.groundClearing` ganhou
  `props` (refs `pacote:prop` ou `pacote:*`, ex.: `flores-de-corativas:*`). `clearingCells` oferece
  também as células com esses props de cenário (só se a célula estiver livre para além deles, fora
  de caminho, curva, água e névoa), e o mesmo marcador `mato-cortado` + ação `rocar` os remove.
  O corte fica em `GameSave.clearedProps` (por mapa, índice da célula) e `uncovered()` tira esses
  props do mapa mostrado; **não** vira `cleared` (grama alta). Regras de trabalho são as que a ilha
  já tinha (nada novo de drop/EXP). O limite de flores continua contando as flores de cenário
  cortadas (`used('flowers')` soma `clearedProps`), então limpar não abre vaga para plantar mais.
  A ação na área aparece como **ícone da foice** (`look('rocar')` → `tool:'foice'`), com o rótulo
  só como dica e o contador em selo; agora chama-se "Limpar área" e cobre grama alta e flores.
- **Fumaça de chaminé (Fase D, 2ª parte):** `core/houses.ts` exporta `fireplaces(house)` (peças
  `lareira*` da mobília) e `CHIMNEY_MOUTH` (boca da chaminé em células: extra `chamine` em
  122,2/48×72 px da arte de 192 px). `studio/sim-view.ts` só manda boca de chaminé quando a noite
  está acesa (`lampLevel` > 0,35), a casa tem o extra `chamine` e alguma lareira dentro; a camada
  de ar (`AirState.chimneys`) desenha uma fumaça fina, curta e translúcida que sobe e segue o vento
  compartilhado. A lareira do morador acende sozinha à noite (regra só de apresentação).
- **Pouso de ave e tremor de galho (Fase D, 2ª parte):** `Critter` (wildlife.ts) ganhou `landed`
  (segundos desde que pousou) e `branch` (célula da árvore onde pousou, para o pássaro). O
  passarinho agora dá pulinhos no galho e a gaivota bica a areia de vez em quando, em vez de ficar
  parada. `particles.ts` dispara `branchTap` uma vez por pouso (mapa pequeno `perchNudge`, nunca
  salvo, teto de 160 chaves) e `canvas.ts` soma `branchTremor` (oscilação que decai em ~0,7 s) ao
  balanço daquela árvore. `studio/branch-taps.ts` guarda só os últimos toques (teto 96, limpa
  sozinho).
- **Ainda não feito nesta fase:** frutos caindo com folhas ao colher e animação de queda do ninho
  (entram na Fase F, efeitos das ações).

## Chão vivo (Fase E — aplicado)

- **Motor (FreeDOM):** `packages/core/ground.ts` (regras puras: `groundRulesOf`, `wetGroundLevel`,
  `dryDay`, `dryDaysBefore`, `crackLevel`, `setGroundLook`/`groundLookNow`), schema
  `settings.ground` em `packages/core/model.ts` (opcional; ausente = igual a antes) e quatro campos
  opcionais no schema de material do pacote (`tileset-pack.ts`): `blend` (1..3, emenda mais larga),
  `wet` (0..2, quanto escurece molhado), `pebbles` (0..1, pedrinhas por célula) e `cracks`
  (0..1, rachaduras por célula). Testes em `tests/ground.test.ts`. `Game.dryDays()` devolve os dias
  inteiros sem chuva anteriores a hoje (usa `weatherAt` e `seasonOf`; determinístico, nada salvo).
- **Desenho:** `runtime-phaser/pack-ground.ts`: `feather()` ganhou escala por material (`blend`,
  mais passos na mesma curva); a umidade escurece a **própria textura de cada material**
  (`wetGroundBrightness`, swatch em cache), mantendo a forma orgânica e os pixels originais.
  Não há véu de umidade por célula. Depois das formas entram as pedrinhas (até três por célula,
  sombra e brilho) e as rachaduras de calor (traços curtos e quebrados conforme a força da seca),
  ambas determinadas pelas coordenadas do mundo, não pelo recorte. `runtime-phaser/ground-cache.ts` põe o estado do chão
  arredondado (4 degraus de umidade, 3 de rachadura) na chave do pedaço, então o chão repinta só
  poucas vezes enquanto seca. `studio/sim-view.ts` calcula o estado por quadro: úmido enquanto
  chove e secando em `drySeconds` reais depois; rachaduras só com onda de calor e `from` dias secos
  em seguida.
- **Limites declarados:** só vale para mapas desenhados como forma orgânica (água ou curvas — a
  ilha é assim); caminhos pintados como camada de cima não escurecem com a chuva; "terra pura" foi
  feita melhorando o visual dos chãos de terra que já existem (terra-agulhas, lama, cascalho, musgo,
  grama clara), sem criar material nem arte nova; rachaduras e pedrinhas são desenho puro, sem
  colisão nem regra.
- **Revisão do criador (31/12/2026, depois de testar a Fase E):** o mapa ficou embaçado, com
  textura terminando em corte reto e carregamento mais lento. Causa: logo depois da Fase E, outra
  sessão trocou o aro curto do terreno (0,66 célula, 9 passos) por um **degrade centrado longo**
  (`TERRAIN_BLEND_REACH` 1,5 célula para cada lado, 30–51 traços em cada sentido por nível de
  terreno, sobre uma camada extra), e os pesos `blend` do pantanal (1,4–1,7) multiplicavam esse
  alcance. Isso borrava todo o mapa e deixava a pintura de cada pedaço lenta demais para o
  orçamento de tempo do cache: os pedaços ficavam por pintar e a **camada distante** (1 px por
  célula) aparecia esticada no título e no carregamento — faixas borradas com borda reta. Correção:
  o desenho do terreno voltou ao aro curto aprovado (0,66 célula, 9 passos; `material.blend` agora
  só 1,15–1,35 no pantanal), `terrainBlendAlpha`/`TERRAIN_BLEND_REACH` ficam exportados e testados
  em `organic-border.ts` mas **não** são usados pelo pintor, e o chão vivo (Fase E) passou a
  procurar o material de cada célula uma vez por pedaço. Conferido abrindo o jogo de verdade em
  Chromium sem janela: título nítido de ponta a ponta, sem faixa borrada nem corte reto; ~27–45 ms
  por pedaço em renderização por software (a emenda longa fazia de 6 a 11 vezes mais traços por
  nível de terreno).

- **Regressão adicional confirmada (31/12/2026):** mesmo após corrigir o aro e o LOD, o chão
  molhado apresentava blocos retos de 16 células e manchas quadradas na praia. A máscara de
  umidade preenchia células inteiras, era ampliada com filtro linear e reiniciava o seno em
  coordenadas locais de cada pedaço. Reprodução em Chromium com o recorte real do título e
  umidade máxima: exatamente os cortes e o aspecto borrado relatados. A correção remove a máscara
  de umidade e usa um swatch escurecido por material (brilho entre 0,64 e 1, em degraus de 1%).
  Mantém as curvas, a areia molhada de maré e o LOD. O cache distingue a origem dos pedaços com
  água, texturas extensas ou decoração espacial; não descarta uma textura compartilhada ainda
  visível. Captura isolada antes/depois no mesmo recorte, com chuva máxima, sem os retângulos
  depois da alteração; 14 testes focados de terreno e LOD passaram. Ainda conferir o menu completo
  e a partida no hardware do criador. Não foi feita alteração de PNG, mapa ou save.

## Efeitos das ações: o que cai (Fase F — aplicado)

- **Motor (FreeDOM):** `Game` ganhou uma fila efêmera `falls` com `takeFalls()` (o mesmo padrão de
  `takeBuried`): `noteFall` guarda `{kind:'fruit'|'nest'; x0,y0 (de onde cai), x1,y1 (onde pousa),
  ref?, item?}`, com teto de 64 e **nada salvo**. Ela é alimentada em dois lugares:
  - `harvestFruit` (colheita de fruta, `commit` verdadeiro e mapa atual): uma queda por fruta
    colhida, saindo da própria posição do galho (`from` do orchard) até o pé da árvore, com
    deslocamento lateral determinado por hash para as frutas não caírem todas no mesmo ponto.
  - `natureUsed` (derrubada de árvore com ninho): depois de `addPiece` do ninho caído, a queda sai
    do centro do ninho na copa (mesma conta do desenho: `propDrawBounds`, `top + h*0,2 + 0,45`,
    com `NEST_SIZE` 0,9) até a célula onde o ninho caiu. Sem célula livre ao lado, nada cai e nada
    é anotado.
  - Testes em `tests/falls.test.ts` (fruta só cai ao colher de verdade; ninho cai da copa até o
    chão ao lado do toco; a fila se esvazia ao ser lida).
- **Desenho:** `studio/particles.ts`: `AirState.falls` (tipo `FallItem`), desenho com queda
  acelerada (parábola), quique curto no chão, giro que morre ao pousar, três folhas soltas ao lado
  (cor da média da árvore que soltou; o ninho solta fiapos secos) e uma nuvem curta de poeira no
  pouso do ninho; a fruta some em fade no fim e o ninho some quando a arte de chão assume.
  `studio/sim-view.ts` drena `takeFalls()` por quadro, resolve a arte (imagem do item para a fruta,
  folha quadrada do pacote para o ninho) e limpa a lista sozinho ao fim da vida.
- **Revisado e já existia:** sacudir a árvore ao colher (`workVisual.reaction = 'shake'`, o mesmo
  desenho de balanço do corte); lascas, faíscas, terra, fibras, gotas, poeira e vapor por ação
  (`settings.workParticles`); estouros e animações fixas por ação (`builtin-effects.ts`); tremor da
  câmera na queda de árvore (`camera.fallShake`); anéis de pesca e de chuva na água.
- **Limites declarados:** o ninho caído já existe como prop no chão no instante da derrubada (dado
  e save iguais aos de antes); o ninho que cai é só imagem por ~0,7 s, então por um instante se vê
  o prop no chão e o ninho descendo até ele. Colmeias derrubadas (mel/seca) ainda não têm queda
  animada. Nada aqui tem colisão, regra ou save.

## Vento compartilhado (aplicado)

O céu também decide como o vento sopra: um único campo (`packages/core/wind.ts`, regras em
[WIND.md](WIND.md)) serve grama alta, flores, árvores, pétalas, folhas, pólen, esporos, poeira dos
passos, o deslize das nuvens e a inclinação da chuva. Céu limpo é calmaria com brisa leve, chuva
sopra e tempestade é vendaval com rajadas; a troca de um céu para outro entra em rampa, nunca em
degrau. É opt-in (`settings.sky.weather.wind`): projeto sem essa configuração fica exatamente como
antes. O vento corre no relógio do jogo, não no relógio de parede — pausar para o vento e carregar
um save sente a mesma brisa. Nada muda em regra, recurso, pesca ou rotina.

## Noite de lua cheia (aplicado)

A lua cheia já era 1 noite em 8 (`fullMoon`, `packages/core/renewal.ts`) e já aparecia como 🌕 na data.
Agora a noite ganha presença:

- **Luar mais forte:** o céu da noite fica mais claro e mais azul (jogo, `skyNow`), e o brilho azul do
  luar sobre o mapa (`moon` em `studio/canvas.ts`) fica cerca de 1,9× mais forte.
- **Reflexo nos rios e lagos:** em `studio/particles.ts` (`drawWater`) as águas paradas dos rios e lagos
  ganham brilhos de luar que ondulam devagar, como um reflexo.
- **Ofertas da lua cheia (`core/shelf.ts`):** a peça rara da semana sai com **20% de desconto** nessa
  noite, e uma oferta especial só de lua cheia aparece (ex.: a Semente noturna), configurada em
  `economy.shop.shelf.fullMoon` (`items`, `price`, `from`). Ela só aparece quando o item existir no jogo.
- A oferta extra semanal da lua cheia (mais uma peça da prateleira, marcada 🌕) já existia e continua.


## Ícone do céu no relógio (aplicado)

O relógio não concatena mais emoji: o host devolve o estado do céu
(`clock().sky`, derivado de weather/cloudy, noite, lua cheia e eventos
realmente ativos) e a HUD desenha a figura resolvida — arte do catálogo do
jogo quando ele declara uma para o estado, senão o desenho do kit da engine.
Chuva e tempestade têm prioridade sobre céu limpo; noite nublada tem figura
própria; lua cheia só em noite limpa. Onda de calor, chuva de estrelas,
arco-íris e vento forte entram como indicador pequeno ao lado, só quando o
estado autoritativo confirma que estão acontecendo, sem substituir a chuva e
sem antecipar segredo. Nenhum sorteio, horário ou probabilidade mudou; estado
que o jogo não tem (névoa, sol entre nuvens) só aparece se o chamador
confirmar o estado real. Detalhe e os 13 estados nomeáveis:
[ICONSET.md](ICONSET.md).
