# Tela de título

Ao começar — jogo novo, reiniciar ou abrir no player — depois da tela de
loading aparece o título: **Continuar**, **Carregar jogo**, **Novo jogo** e
**Opções** sobre uma
ilhazinha viva. Atrás, o jogo espera pausado: relógio, abertura do barco,
tempestade e ordens só começam depois da escolha.

## A ilhazinha

É um clone pequeno da cena inicial, não uma arte separada: um recorte do mapa
real desenhado pelo mesmo `drawScene` do jogo, de dia, com o barco na margem
quando ela cabe no recorte — e, quando a margem fica fora, ancorado numa
célula de mar no rodapé do enquadramento, inteiro dentro da tela. Sem
`settings.title.at`, o enquadramento é escolhido por composição buscando na
cena inicial inteira, não só ao redor do acampamento de chegada (que pode
ficar terra adentro, longe da praia): grama no topo e à direita, mar à
esquerda e no rodapé, faixa de areia em diagonal sob o logo e o menu e areia
no canto inferior direito. A distância até o acampamento só desempata
(0,4 por célula) e o cenário à direita entra com bônus limitado, para uma
mata densa não vencer a praia. A cena vive como a do jogo: água animada com
espuma, borda de areia desvanecendo, sombras do sol e brisa no barco e nas
árvores. Um punhado do elenco (quem tem sprite, sorteado a cada abertura)
passeia pela grama da direita, longe do logo e do menu, para, encontra um
vizinho e conversa de frente — um balão de cada vez, um depois do outro,
no mesmo componente de balão do jogo (`createHeadLayer`), subindo
desamassando e amassando ao sumir, e com os mesmos sinais de uma conversa
ambiente normal: os três pontinhos se formando ou um ícone do iconset da
UI (conversa, coração, carinha), nunca glifo ou emoji próprio do título. São agentes próprios do diorama
(`packages/core/title-screen.ts`): nunca salvam, envelhecem, recebem ordem
nem mexem no jogo atrás.

A ilhazinha vive um dia comprimido em ciclo de 96 segundos: dia claro, uma
chuva curta com nuvens e anéis na água, **trinta segundos de entardecer**
(oito de dourado/laranja, catorze devagar pelo pico de terracota rosada —
tempo de perceber os sprites quase pretos, com luz de cima do lado do sol,
contra o chão quente — e oito de roxo fechando), noite limpa e amanhecer
rosado e dourado pálido, sem
repetir o âmbar do entardecer — a mesma noite do jogo: escura e só levemente
azul, um pouco mais clara que antes. À noite as luminárias acendem com fade (arte acesa
em crossfade e poça de luz crescendo junto). Os vagalumes verdes só saem
depois que o entardecer termina e a noite fecha de verdade — nunca junto
com as luminárias no começo do escurecer — sobre a grama e só sem chuva,
como no jogo. O mar ganha brilho de lua com
cintilação de estrelas na água. Se o recorte não tiver luminária própria, o
título empresta o prop de lampião do projeto para o clone; projeto sem arte
de luminária ganha postes desenhados só no título. Com "Tremor e flashes"
desligado nas opções, a cena fica parada numa tarde calma; clima reduzido
deixa a chuva bem mais fraca.

O bonito do jogo mora no título também: a mesma camada ambiente do jogo
(`createParticles`) roda sobre o diorama — folhas em rajadas e pétalas por
espécie, pólen, esporos, borboletas coloridas, passarinhos, abelhas nas
flores, gaivota sobre o mar, caranguejos na areia, formigueiros, ninhos,
espuma, reflexos e bolhas na água, brasas de fogueira e névoa de cachoeira
quando estão no recorte. Vagalume e anel de chuva não duplicam: os do
título continuam e os da camada ficam desligados nesses dois. As janelas do
ciclo (`titleSky`) mostram o resto na hora certa: **arco-íris** dissolvido
no céu, de ponta a ponta da tela (a mesma geometria do jogo,
`core/rainbow.ts`), logo depois que a chuva do título passa, **estrelas cadentes** e **água luminescente**
na beira da praia no fundo da noite (com as ondinhas coloridas na água),
mar cristalino de dia, ressaca na chuva, lua cheia à noite e **orvalho**
cintilando no amanhecer. As estrelas do título são as mesmas do jogo
(`meteorFlight` em `core/weather.ts`): nascem com ponto de pouso na parte de
baixo da tela e caem até ele, com halo em camadas, brilhinhos da cabeça e da
cauda apagando na descida e, ao tocar o chão, clarão curto, anel luminoso e
faíscas da cor da estrela; a noite do título também clareia de verdade
durante a chuva (`meteorAmbient`). Clima reduzido tira o clarão do pouso. Se o recorte não tiver cogumelo brilhante (prop de
esporos), o título empresta até dois do projeto para a grama da direita,
longe do logo e do menu, só no clone — o mapa de verdade não muda.

## Os botões

- **Continuar**: só aceso com save guardado, com o nome da ilha e o dia/hora
  da última partida embaixo; carrega essa partida (com a tela de loading do
  barco de novo) sem mostrar o título outra vez.
- **Carregar jogo**: abre as três ilhas e os slots de cada uma (ver
  docs/SAVE.md) sobre o título.
- **Novo jogo**: só ocupa uma ilha livre; com as três ocupadas, avisa e
  oferece ver as ilhas em vez de apagar alguma. A mesma tela de carregando
  aparece com fade sobre o título, a cena do jogo aquece atrás dela e ela
  sai com fade para a abertura. **Continuar** carrega com a tela de
  carregando do mesmo jeito, e
  **Pular** na história de abertura também: fade para o carregando, acampamento
  aquecido atrás, fade de volta — nada engasga. A tela de carregando sempre
  abre e fecha com fade.
- **Opções**: a mesma janela de Configurações da pausa (som, tela, jogo,
  controles), sobre o título.

A abertura nasce do branco: um véu branco desvanece devagar (~2,6 s)
revelando a ilhazinha, as opções surgem em fade uma depois da outra e, por
último, o logo surge de um brilho branco estourado que assenta na cor
normal. Durante a sequência o menu não recebe clique nem foco; movimento
reduzido mostra tudo direto. Se uma tela de carregamento ainda está por
cima, o título espera branco e parado atrás dela: a sequência só começa
quando o carregamento volta ao branco e o revela, nunca escondida.

O cursor já é o do jogo desde a abertura: a luva de dedo apontando sobre o
cenário e a mão aberta sobre os botões, sem seta do sistema. Setas sobem e
descem no menu; o botão principal já vem focado. Passar o mouse
ou focar acende o botão com brilho dourado e crescimento com mola (o padrão
"Glow Filter Hover Highlight" dos exemplos do Phaser, em CSS porque o menu é
DOM), com um brilho varrendo a pílula; clicar afunda e volta. A música do
título (`settings.title.music`) toca em loop atrás da ilhazinha e entrega
para a abertura na transição; sem faixa própria, toca a música do mapa
inicial.

## Configuração (`settings.title`, opcional)

Sem nada no projeto, o título aparece com o nome do projeto. Para ajustar:

```json
"settings": { "title": { "name": "Tidepaws", "residents": 5, "at": {"x": 96, "y": 150} } }
```

- `enabled: false` — entra direto no jogo, sem título.
- `name` — texto do logo (padrão: título do projeto).
- `logo` — imagem do logo (caminho em `media/…` ou data URL), mostrada no
  lugar do texto, exatamente como a arte. Sem ela, fica o texto com a onda.
- `residents` — quantos do elenco passeiam (0–12, padrão 5).
- `at` — centro do recorte em células, respeitado exatamente como dado
  (padrão: busca de composição na cena inicial inteira, com o acampamento
  de chegada só como desempate).
- `music` — faixa do título, no mesmo formato de `settings.music`
  (`src` em `media/audio/…`, `volume`, `crossfadeMs` do loop; `0` repete
  direto). O volume segue Configurações → Música, e o arquivo entra no
  carregamento da tela de loading como qualquer outro som do projeto.

## Onde vive

- Lógica pura do diorama: `packages/core/title-screen.ts`
- Tela e transição: `packages/studio/title-screen.ts` + `title.css`
- Ligação (pausa, Continuar/Carregar/Novo/Opções): `packages/studio/sim-view.ts`
- Testes: `tests/title-screen.test.ts`

Ao clicar em Continuar ou Novo jogo, toca um sonzinho curto de início (duas notas quentes sobre uma onda suave, sintetizado em `packages/studio/sfx.ts`, sem arquivo de áudio).

## Desempenho

A busca do enquadramento usa somas prefixadas por tipo de terreno (e por
props): cada recorte candidato vira contagens de retângulos, então varrer a
cena inicial inteira não reescaneia célula por célula. O recorte desenha só
o que cabe nele: camadas de tiles limitadas à vista,
props indexados por pedaço do mapa (cena parada, `indexed` no `drawScene`),
objetos fora da tela fora do desenho e cache do chão com hash curto em vez
da lista de referências. Atrás do título o jogo não desenha nem roda o loop
do Phaser (`rest` no `map-stage`): ele acorda na escolha. O diorama pinta a
~20 fps e, numa máquina lenta, baixa a taxa em vez de engasgar; com movimento
reduzido, segura uma imagem só. Medido em cena sintética do tamanho da ilha
(192×192, 5.000 props, 600 objetos): ~92 ms → ~15 ms por quadro na VM de
teste, sem mudar o visual. O chão segue o LOD de vista distante da
OT-03 (`docs/PERFORMANCE.md`): projetos pixel art compõem título e pedaços
de chão na resolução nativa (1×), em coordenadas inteiras, e ampliam a
imagem inteira por CSS pixelado, evitando emendas e filtragem dupla. Os
projetos sem pixel art podem usar `titleRenderScale` (teto 2×; qualidade
leve 1,25×). Ilha inteira em miniatura em 1/4 (~34 MB de CPU calculados, contra o
pico de 513 MB medido antes), aquecimento só do recorte e da primeira
vista, em fatias de tempo.

## A tela de carregamento do barco (`settings.loading`, opcional)

Antes do título, o carregamento é simplificado: fundo branco, o logo
pequeno pulsando num cantinho (canto inferior direito), sem barco, sem
dica e sem porcentagem — a dica só aparece depois que o jogador escolhe
começar. Com movimento reduzido, o logo fica parado. A tela do barco
aparece ao iniciar ou continuar pelo título, ao carregar uma partida e ao
pular a história de abertura (reiniciar volta ao título, então passa pelo
branco simples outra vez; sem título no jogo, a abertura é o barco) — e a regra do branco vale
para toda tela de carregamento: entra e sai sempre por uma tela branca
suave, antes e depois. A cena anterior desvanece para o branco, o barco
surge dele; na chegada, a tela volta ao branco e só então a cena seguinte
(título ou jogo) é revelada a partir do branco. Movimento reduzido pula o
branco. O visual creme opaco dos menus (mockup, ver `docs/UI_KIT.md`) vale
também para o menu Construir e seus painéis, não só para as janelas do
HUD e o título. Um barco navega pelo
mar animado até a ilha e o lugar dele na rota é a porcentagem real do
carregamento, até o "Chegamos à ilha!" dos 100%, que só vem quando o jogo
atrás da tela está pronto de verdade. A porcentagem exibida fica sempre
entre 0% e 100% e o barco nunca anda para trás: o tempo de cada quadro é
segurado entre 0 e 100ms, então um quadro com carimbo anterior ao último
não empurra o barco para antes do começo (era daí que saíam porcentagens
negativas). No meio da tela, em vez de rótulo de etapa ("carregando as
artes" e afins), vai uma dica engraçadinha do jogo, sorteada a cada
carregamento e trocada a cada 4 segundos se demorar, nunca a mesma duas
vezes seguidas. No alto vai o mesmo logo do título (`settings.title.logo`);
sem logo, o nome do jogo. Com movimento reduzido (opção do jogador ou do
sistema), o barco avança com o progresso sem balanço, ondas paradas e sem
deslize.

A arte é do jogo, na pasta dele — nunca em `public/` da engine. Os sprites
configurados são buscados e decodificados antes de a cena ser revelada:
nenhum desenho vetorial aparece no lugar deles para depois trocar. Sem
configuração, ou com arquivo faltando, a peça simplesmente não aparece e
nada trava. Antes de o projeto ser conhecido, o cantinho do carregamento
simples fica branco e vazio — nenhum monograma genérico; o logo do jogo
aparece, já decodificado, quando o projeto chega. Durante qualquer tela
de carregamento, fade ou cutscene os controles ficam mortos (sem pausa,
sem ESC, sem ordens, sem câmera) até a transição terminar; pausar só
antes ou depois dela. A trava é uma só
(`packages/runtime-phaser/transition-lock.ts`), compartilhada por
carregamento, história inicial, visita, névoa, fade de interior, troca de
área e `transition.fade` de evento:

```json
"settings": { "loading": {
  "boat": "art/loading/boat.png",
  "terrain": "art/loading/terrain.png",
  "palm": "art/loading/palm.png",
  "tree": "art/loading/tree.png",
  "shell": "art/loading/shell.png"
} }
```

Os caminhos são relativos a `Projects/<id>/media/` (data URL também serve) e
cada arte é opcional por si. `terrain` é o atlas de tiles de 48px de onde a
tela recorta o mar (linhas a partir de y=480), a areia (y=192) e a grama
(y=48). As dicas também são do jogo, no mesmo lugar da arte dele:
`"tips": ["...", "..."]` dentro de `settings.loading` troca a lista inteira
(até 100 frases); sem `tips`, valem as 20 dicas padrão do jogo da ilha em
`packages/core/loading.ts`. A abertura da FreeDOM (`packages/brand/boot.ts`)
é outra tela e não muda. Lógica do teto de 99%, do deslize do barco, da
porcentagem exibida e do sorteio das dicas: `packages/core/loading.ts`;
tela: `packages/studio/preload.ts` + `preload.css`; testes:
`tests/loading.test.ts`.
