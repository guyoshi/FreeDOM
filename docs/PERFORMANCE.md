# Benchmark FreeDOM 2D

## Custo por módulo (Lote E, item E4): `npm run cost`

Quanto pesa cada módulo do catálogo e quanto custa o turno do núcleo com ele ligado e desligado.

```
npm run cost -- --ticks 200 --repeats 2
npm run cost -- --project ..\Projects\island-demo\island-demo.freedom.json --ticks 100
npm run cost -- --measure audio,lighting,particles,filters,camera --json
```

O que sai por módulo: se está **ligado** na seleção do projeto (os obrigatórios — phaser, zod, core —
sempre), os **pacotes** npm que ele declara, o **peso** do pacote (arquivo de entrada, bruto e gzip;
o primeiro módulo que traz o pacote paga a conta e os outros dizem `dividido com …`) e o **turno do
núcleo** (ms por turno) com o módulo desligado, mais o **delta** contra a referência com o **ruído**
da medição ao lado (`dentro do ruído ±0,05` quando a diferença não diz nada).

Como a medição é feita: cada passagem cria o mundo de novo com a mesma semente, aquece alguns turnos
e cronometra `--ticks` turnos; as medições são **intercaladas** (referência e cada módulo, um depois
do outro) e a primeira rodada é descartada, senão quem mede primeiro paga sozinho o aquecimento do
motor — foi o que aconteceu na primeira tentativa, com deltas falsos de −0,2 ms.

**O que o número diz e o que não diz.** Os módulos do catálogo ligam subsistemas do
**renderizador** (`runtime-phaser/module-wiring.ts`: áudio, luz, partículas, filtros, câmera) e o
núcleo do jogo **não lê a seleção**: por isso desligar um módulo não muda o turno, e o relatório
mostra isso em vez de inventar ganho. O que muda com um módulo é o que o navegador desenha e toca —
isso é medido pelo `benchmark:core` e pelo medidor de página (`tools/play-bench.py`), não aqui. O
peso é o da biblioteca do módulo, não o pedaço do build do jogador: esse é o `npm run peso`.

| Arquivo | O que é |
|---|---|
| `packages/core/module-cost.ts` | `measureTickMs`, `selectionOf`, `moduleCosts` |
| `tools/cost.ts` | o comando (`npm run cost`) e a leitura do peso em `node_modules` |
| `tests/module-cost.test.ts` | os testes do gate do E4 |

Não confundir execução em software com FPS em GPU de jogador. Os números são amostras locais, não metas garantidas. O teste visual usa geometria provisória e uma entidade, não uma simulação de milhares de moradores.

## Reproduzir
- `npm run benchmark:core`: mapas sintéticos determinísticos 256², 512², 1000²; validação + grid e DDA de 8 luzes × 192 raios.
- No Windows execute `tools/bat/benchmark.bat`. Instala Playwright/Chromium numa venv separada, compila, mede o jogo de exemplo no `play.html` e guarda freedom-benchmark.json. Não altera configurações do sistema.
- Linux/macOS: npm ci; npm run build; python -m pip install -r requirements-benchmark.txt -r requirements-sprites.txt; python -m playwright install chromium; python tools/play-bench.py --project examples/demo/demo.freedom.json --keep-title --seconds 6 --out freedom-benchmark.json. Linux CI instala dependências de Chromium com --with-deps.
- Workflow benchmark.yml roda matrix Ubuntu/Windows e guarda artifact por SO. Execução no PC do autor requer rodar o batch; não simular resultado Windows com Linux.
- O jogo medido no CI é a fixture genérica da engine, `examples/demo/demo.freedom.json` (criada por `npm run author -- create examples/demo/create-project.json` e com duas pessoas no mapa), para o CI rodar sem nenhum jogo do criador. `--keep-title` mede o boot até a tela de título; sem ele o medidor entra no jogo (precisa de um projeto com jogador, como um jogo de verdade).
- `tools/stress-sim.ts` mede a simulação da ilha sem tela com mais moradores e bichos (`node --experimental-strip-types tools/stress-sim.ts Projects/island-demo/island-demo.freedom.json 15 30 1200`), sem tocar no jogo (cópia em memória). Medido em 31/12: 4 ou 15 moradores, 0 ou 30 bichos domésticos dão o mesmo custo por turno (~6,5 ms) e 17–42 buscas de caminho em 1.200 turnos — população não é o gargalo. O custo está na **virada do dia** (congelamento de 1,5–2,4 s) e em engasgos de 50–200 ms: o perfil de CPU mostra `structuredClone` da cena inteira em `withTagged`, colisão do mapa reconstruída do zero a cada assinatura (`collisionOf` guardada por objeto de cena) e a varredura do amanhecer em `liveNature`. Detalhes em `Projects/island-demo/docs/OTIMIZACAO.md` §5.
- **Medição real da ilha (31/12, `--gpu --seconds 10`, 1920×1080):** o medidor agora entra no jogo sozinho — clique de verdade em "Novo jogo", "Pular" na introdução e só começa a contar quando o mundo é entregue à tela (`worldListings > 0`; os contadores existem já na introdução, então esperar por eles não bastava). Primeiro relatório válido do jogo aberto (máquina dividida com outros processos, então FPS ainda não é oficial): boot 17,8 s, 12,2 FPS, p50 66,6 ms, p95 200 ms, 16,1 redesenhos/s, **163 itens de mundo criados por repintura** (2.533/s), 246 sprites tocados por repintura, 220 props varridos, 147 árvores, 586 frutas/draw, terreno 156,2 MB (pico 157,4 MB, 97 pedaços), água repintada 10,4/s e terreno 0,4/s. Próximo alvo (OT-02): reaproveitar a lista do mundo entre repinturas.
- `tools/benchmark-browser.py` e `tools/player-smoke.py` foram aposentados em 31/12: eles abriam `effects.html`, `studio.html` e `game.html`, páginas que não existem mais (as abas do Studio substituíram as duas primeiras e o jogo é `play.html`). O smoke de efeitos/estúdio por navegador precisa ser refeito sobre as páginas atuais; até lá não há substituto para aquele smoke.

## Resultado de núcleo local, Linux / Node 24.24
| Mapa | Tiles | Preparação (ms) | Sombra 8 luzes média (ms) | p95 (ms) |
|---|---:|---:|---:|---:|
| 256² | 65.536 | 46,5 | 0,81 | 3,17 |
| 512² | 262.144 | 62,2 | 0,65 | 1,35 |
| 1000² | 1.000.000 | 189,8 | 0,52 | 0,70 |

Números de uma execução, sujeitos a JIT/cache e máquina. Não representam frame completo ou carga de IA/simulação. Não comparar tamanhos como se fossem testes isolados: o raio local é fixo, a preparação cresce com mapa. 

## Resultado visual local inicial — Linux, Chromium 158, WebGL em software
Smoke visual: ciclo, luz seguindo entidade, sombras, normal maps, nove filtros avançados, áudio, transição real e edição integrada. 512² (262.144 tiles), pool de 4.897 imagens, 7.332 oclusores, uma luz, relógio e fog, 131 amostras: média 45,91 ms (~21,8 FPS), p95 84,5 ms; zero erros JS/GLSL. Resultado anterior à fusão com o novo player; não é teste da GPU real nem garantia de 60 FPS. O player ainda materializa o mapa inteiro e precisa adotar o mesmo culling/pool de produção, com camadas e props.

Repetição após integrar o Studio multi-mapas: 130 amostras, média 46,64 ms (~21,4 FPS), p95 67,70 ms, mesmo pool de 4.897 e 7.332 oclusores, zero erros JS/GLSL; smoke Studio integrado passou.

## Sombras suaves — 27/12/2026
Mesma máquina Linux, software, `benchmark-browser.py`: antes média 61,2 ms / p95 78,1 ms; depois média 57,5 ms / p95 63,6 ms. Uma execução cada; a diferença está dentro do ruído provável e não indica regressão. Várias luzes (custo cresce com área × luzes × 5 amostras) e GPU real ainda sem medição.

## Jogo real no player — OT-00 (31/12/2026)

`tools/play-bench.py` mede um jogo de verdade em `play.html` (o mesmo `sim-view` do TESTAR):
é o braço "jogo real" da mesma família de `benchmark-core.ts` e `benchmark-browser.py`, não um
benchmark paralelo. Usa a mesma `.venv-benchmark` (Playwright + Chromium).

```
.venv-benchmark\Scripts\python.exe tools\play-bench.py --project Projects/<jogo>/<jogo>.freedom.json --gpu
```

Mede: carregamento até o jogo na tela, tempo do arquivo do jogo (leitura e decodificação),
tempos de quadro (média, mediana, p95, p99, pior), pilha JS, terreno guardado e seu pico,
megapixels de canvas, o que a tela Phaser guarda (texturas, objetos, folhas) e a contagem de
trabalho por segundo. `--gpu` usa a placa de verdade numa janela; sem ele, desenho em software
(repetível, não fala de GPU). `--dpr 2` simula tela a 200%; `--hold ArrowRight` mede andando;
`--seconds N`, `--port`, `--keep-title`, `--executable`, `--out`.

A contagem de trabalho vem de `packages/core/perf.ts`: o motor soma números num objeto simples
(uma soma por acontecimento) e a página publica em `window.freedomPerf()`. Nada no jogo lê
esses números. Contadores: `draws`, `repaints`, `signatureChars`, `charactersListed`,
`worldListings`, `worldItems`, `worldItemsMade`, `marksListed`, `groundPainted`, `groundKept`, `groundBytes`,
`groundPeakBytes`, `groundLod`, `groundBytesLod0..3`, `groundAuxBytes`, `groundEvicted`, `groundFar`, `simCopies`, `treesScanned`, `fruitSlots`, `pathCalls`, `pathCells`.

### Ilha — OT-00, antes das otimizações (PC do autor)

Windows 11, AMD Radeon (TM) Graphics, ANGLE/Direct3D 11, Chromium 151, janela 1920×1080, jogo
novo com título e abertura pulados, 10 s de amostra. Uma execução por cenário; não é média de
três.

| Cenário | FPS | Quadro | p95 | Pior | Pilha JS | Terreno | Pico | Canvas | Boot |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Parado, 100% | 21,0 | 47,7 ms | 149,8 ms | 283 ms | 291 MB | 87,8 MB | 1.089 MB | 10,2 MP | 19,9 s |
| Andando, 100% | 43,2 | 23,1 ms | 50,1 ms | 117 ms | 285 MB | 60,8 MB | 1.424 MB | 10,2 MP | 18,3 s |
| Parado, 200% (`--dpr 2`) | 17,6 | 56,9 ms | 133,3 ms | 183 ms | 336 MB | 90,0 MB | 1.442 MB | 28,1 MP | 16,8 s |

Arquivo do jogo: 19,3 MB, leitura 279 ms, decodificação 23 ms. Trabalho por segundo (parado,
100%): 25,1 quadros pedidos à tela e 28,5 repinturas completas; 6.140 caracteres de assinatura
por quadro; 25,1 listas de mundo com 8.996 itens; 11,7 pedaços de terreno pintados; 722 cópias
completas do estado da simulação; 17.697 árvores verificadas e 70.789 posições de fruta.

Estes são os números de partida (OT-00). Cada etapa seguinte registra aqui o antes e o depois,
com a mesma janela, placa e cenário. O plano e as etapas estão em
`Projects/island-demo/docs/OTIMIZACAO.md` (repositório do jogo).

### OT-01 / OT-02 · pomar — depois (31/12/2026)

`Game.fruits()` deixa de pedir o pomar duas vezes por quadro (a segunda era para as trilhas de
formiga, que agora recebem a lista pronta: `antTrails(map, visual)` com os mesmos padrões de
antes), e `Orchard.entries` guarda as árvores com fruta por lista de objetos do mapa
(`WeakMap`), refazendo só quando a lista muda. Medido no mesmo cenário (parado, 1080p, 10 s,
placa real), três execuções: árvores verificadas por quadro 705 → 335/334/332; posições de
fruta 2.820 → 1.340/1.338/1.329; cópias da simulação 28,8 → 25,2/25,2/25,3; assinatura 6.140 →
5.810 caracteres por quadro; quadros por segundo 21,0 → 39,5/41,0/44,8 e mediana 33,3 → 16,7 ms
nas três. A subida de FPS não é só desta mudança (entraram commits de outro trabalho entre as
duas medições e a de partida foi uma execução só); o que se atribui a esta etapa é o trabalho
por quadro, que caiu pela metade. Testes: `npm test` 422/422 e os testes da ilha de pomar,
suprimento, trilhas e caminhada passando.

### OT-03 · água separada do terreno — depois (31/12/2026)

Antes, cada batida da água (e o brilho que corre sobre ela) era, para o cache, um pedaço novo:
pintava-se o pedaço inteiro — contornos, penas das bordas, terra, caminhos — e guardava-se
outra cópia da imagem. Agora cada pedaço tem duas camadas: a **água** (base animada, sombra de
profundidade, rio e brilhos) por baixo e a **terra** (formas, espuma, areia molhada, caminhos,
pontes) por cima. A água é repintada na própria camada quando muda de fase; a terra nunca é
repintada por causa dela. O custo e a memória passam a seguir o que está na tela.

- `drawGround` (pack-ground.ts) ganhou `part: 'land' | 'water'`: desenha só a terra ou só a
  água. `part` ausente continua pintando tudo (editor, vista distante), como antes.
- `ground-cache.ts`: o `slot` do cache não tem mais o quadro da água nem o brilho (que viraram
  `waterState` dentro do pedaço); a chave estática continua com `landMoves`, maré, imagens
  carregadas, hash do recorte, curvas e caminhos. As máscaras de profundidade e do rio ficam
  guardadas no pedaço (1 pixel por célula) e não são refeitas a cada fase.
- `canvas.ts`: em vez de um item por pedaço na tela Phaser, vão dois — `gw:x,y` (água) e
  `g:x,y` (terra), nessa ordem, cada um com sua versão. `groundView().paint` também desenha
  água e depois terra. `perf.groundWaterPainted` conta as repinturas só da água.
- `tools/ground-check.py`: pinta o mesmo recorte das duas formas (numa imagem só e em duas
  camadas) em três instantes e compara pixel a pixel; confere também que o cache mantém a
  terra e repinta só a água. Resultado na ilha: **0 pixels diferentes em 3.686.400** por
  comparação (mar e rio, três fases cada), terra mantida e água repintada em 9 de 9 pedaços.

Medido no mesmo cenário (parado, 1080p, 10 s, placa real), três execuções depois contra três
antes:

| Medida | Antes (3 execuções) | Depois (3 execuções) |
|---|---:|---:|
| Quadros por segundo | 39,5 · 41,0 · 44,8 | 54,8 · 57,5 · 54,8 |
| Quadro mediano | 16,7 ms | 16,7 ms |
| p95 | 50,1 · 66,6 · 50,0 ms | 33,2 · 16,9 · 33,3 ms |
| Pior quadro | 100 · 183 · 100 ms | 83 · 50 · 67 ms |
| Terreno guardado agora | 137,2 MB | 51,8–54,0 MB |
| Pico do terreno | 1.435 MB | 513 MB |
| Pedaços pintados por segundo | 9,1–11,7 | 1,0–1,2 (+ 5,2–11,7 só da água) |
| Carregar até o jogo | 18,0 s | 10,9–11,7 s |

Andando (`--hold ArrowRight`): 58,2 quadros por segundo, p95 16,8 ms, pior 50,1 ms (antes
43,2 / 50,1 / 117 ms). Tela a 200% (`--dpr 2`): 50,9 quadros por segundo, p95 33,4 ms (antes
17,6 / 133 ms), 28,8 megapixels de canvas.

O pico de 513 MB acontece **na tela de título**, que desenha a ilha inteira em miniatura: são
~119 pedaços guardados ao mesmo tempo (dois canvases cada). Baixar esse pico pede o LOD de
vista distante citado na OT-03 do plano (pedaço em resolução menor quando o pixel na tela é
menor que o do mapa) — tratado na seção seguinte, junto com o resto da OT-03.

### OT-03 · LOD de vista distante e orçamento unificado — depois (31/12/2026)

Antes: `groundView` recebia a escala da vista e ignorava ao pintar. Pedaço de 16×16
células nascia sempre em resolução cheia (tile de 48px → 768×768, ~4,72 MB de terra+água
no CPU), mesmo desenhando a ilha inteira em miniatura. O orçamento de 56 MB não segurava:
o despejo parava no primeiro pedaço recente (<24 desenhos) e máscaras, scratch,
`pathLayers`, `places` e cores ficavam fora da conta. Pico medido na tela de título:
**513 MB** (~119 pedaços, dois canvases cada).

Depois:

- **LOD por escala, quantizado com histerese** (`packages/core/ground-lod.ts`, puro e
  testado): escala ≥0,75 → 1; ≥0,375 → 1/2; ≥0,1875 → 1/4; abaixo → 1/8. Trocar de
  nível pede passar da fronteira com ~15% de folga, nos dois sentidos — mas só entre
  níveis vizinhos: salto de zoom por mais de uma faixa (vista distante → perto)
  troca na hora, senão o pedaço grosso ficava esticado e o chão borrado de perto.
  Pedaço de chão (terra e água) usa o LOD na vista distante. De perto,
  projetos `pixelArt` pintam na resolução nativa (1×), com amostragem
  `NEAREST` no Phaser e no canvas, sem misturar os texels. O título também
  compõe os pedaços em coordenadas inteiras antes de ampliar o canvas por CSS:
  evita linhas de junção em escalas fracionárias. A pintura em 1,5× custava
  2,25 vezes os pixels por pedaço e introduzia filtragem indesejada.
  Projetos sem pixel art continuam podendo pintar em 1, 1,5 ou 2×.
  LOD distante e a vista de 1px/célula continuam lineares.
- **Orçamento unificado com teto duro de 160 MB**: terra e água contam CPU + cópia
  GPU (a textura que a tela guarda), máscaras só CPU (1px/célula), e entram na conta
  scratch, `pathLayers`, swatches, cores e a vista distante. O despejo é LRU até caber,
  protegendo só a tela atual — recente sem proteção sai igual. Troca de mapa limpa
  `places`, scratch, camadas de caminho, swatches, cores e vista distante do mapa
  anterior.
- **Aquecimento contido**: só o anel em volta da vista (recorte do título, primeira
  vista no loading), primeiro para onde a câmera vai (`warmGround` com direção), em
  fatias de ~6 ms e só com folga no teto. Nunca a ilha inteira em resolução cheia.
- **Vista distante enquanto o LOD não chega**: em nível 1/4 ou 1/8, os pedaços novos
  pintam em fatias por quadro e a vista distante de 1px/célula (`drawGroundFar`) fica
  por baixo até completar; quem pula quadro igual redesenha enquanto faltar pedaço.
- Contadores novos em `perf.ts`: `groundLod`, `groundBytesLod0..3`, `groundAuxBytes`,
  `groundEvicted`, `groundFar`. `groundBytes`/`groundPeakBytes` agora são a conta
  unificada (pedaços + auxiliar), não comparáveis direto com os números CPU-only de
  antes.

Antes/depois da ilha inteira (119 pedaços, terra+água em todos — pior caso; o depois é
**calculado**, não medido em tela):

| Vista | Antes | Depois |
|---|---:|---:|
| Ilha inteira (~0,21 de escala) | 513 MB medidos (CPU) | LOD 1/4: ~34 MB CPU, ~68 MB unificado + ~3 MB de auxiliar |
| Vista próxima (zoom normal, escala ~1,17) | pintura em 1,5× (2,25× os pixels) | pixel art: pintura nativa 1× e NEAREST |
| Teto | 56 MB que não segurava | 160 MB unificado, despejo LRU até caber |

Teste: `tests/ground-lod.test.ts` cobre escala→LOD, resolução nativa de perto em pixel art, supersample em outros projetos, histerese, bytes por nível/escala, ilha
inteira cabendo no teto, despejo protegendo só a tela e ordem de aquecimento com
direção. Falta medir em tela no PC do autor (`tools/play-bench.py`, mesmo cenário da
OT-03) para confirmar o pico novo; até lá o número do depois é conta, não medição.

### OT-02 · primeiro pedaço: ler a simulação sem copiar (31/12/2026)

`Simulation.state()` devolve uma cópia inteira do estado (mundo, agentes, ordens, recargas) e
quase tudo o que só olha — pintor, balões, `activityOf`, posições — pedia por ela. E dentro da
própria simulação, `this.world.snapshot()` (outra cópia do mundo) era chamado em `running()`,
`paced()`, `anyoneNear()`, no laço de cada agente por tick, só para ler `tick` e `entities`.

- `World` ganhou `tick` e `entities` (leitura viva, sem cópia); `snapshot()` continua para quem
  guarda ou compara (save, `before` do tick).
- `Simulation` ganhou `entities`, `ordersView`, `cooldownsView` e `agent(id)` — leitura viva, só
  para quem olha; `state()`/`snapshot()` seguem sendo cópias (save, undo, testes, API editável).
- `simulation.ts`: 16 leituras de `world.snapshot().tick/.entities` passaram a ser vivas.
- `game.ts`: `characters()`, `get position()`, `atWork()`, `balloonOf()`, `openOrder()` e afins
  leem por `sim.entities` / `sim.ordersView`; `sim-view.ts` passa `sim.cooldownsView` ao pintor.

Medido no mesmo cenário (parado, 1080p, 10 s, placa real): cópias do estado **por quadro** de
25,2 para 4,9–5,2 (−80%); por segundo, de 1.110 para ~220–280. Quadros por segundo no mesmo
período: 43,8 e 57,8 (ruído da máquina — outro trabalho rodava no mesmo PC); mediana 16,7 ms
nas duas. Testes: `npm test` 422/422; testes da ilha de caminhada, suprimento, água, terreno e
pomar passando.

Falta da OT-02: a assinatura JSON de ~5.700 caracteres montada a cada quadro (o maior item que
resta dessa família), a lista de coisas entregue à tela ~30 vezes por segundo (map-stage.world
reconciliando todos os itens) e o pintor 2D (`drawScene`) refeito ~27 vezes por segundo.

### OT-02 · segundo pedaço: assinatura do quadro, lista da tela e configurações (31/12/2026)

- **A assinatura do quadro** (o que decide se o chão da cena precisa ser pintado de novo) era
  escrita como texto JSON — ~5.700 caracteres montados a cada quadro, dezenas de vezes por
  segundo. Agora é um **resumo** de 64 bits (`packages/core/digest.ts`): percorre o mesmo valor
  uma vez e mistura números e letras em dois hashes de 32 bits, sem escrever texto nenhum.
  Mesmo critério de antes (igual → não repinta; diferente → repinta); números contam até o
  milésimo, que é o limite do que um mapa em pixels mostra.
- **A lista entregue à tela** (`mapStage.world`, ~30 vezes/s com ~350 itens): cada sprite agora
  guarda o que já lhe foi dito (`told`) e os setters (origem, posição, tamanho, rotação, flip,
  profundidade, alfa, visível, tinta) só rodam quando o valor muda. O brilho/contorno
  (`light`) deixou de perguntar a qualidade a cada item: a qualidade é lida uma vez por lista.
  Novo contador `perf.spritesTouched` diz quantos sprites realmente mudaram.
- **As configurações do jogador** (`playerPrefs()`): cada chamada lia e decodificava o texto do
  navegador (`JSON.parse` + validação + 11 chaves). Com `light()` perguntando por item por
  lista, isso era ~11 mil decodificações por segundo. Agora a resposta é guardada enquanto o
  texto guardado é o mesmo (outra aba mudando é vista); `setPlayerPrefs` limpa o guardado.

Medido no mesmo cenário (parado, 1080p, 10 s, placa real), três execuções:

| Medida | Antes | Depois (3 execuções) |
|---|---:|---:|
| Caracteres de assinatura por quadro | 5.700 | **14,7–14,8** |
| Sprites tocados por lista (de ~350 itens) | 350 (todos) | **43 · 65 · 94** |
| Quadros por segundo | 43,8 · 57,8 | 51,8 · 56,6 · 51,5 |
| Quadro mediano / p95 | 16,7 ms / 17–50 ms | 16,7 ms / 17–33 ms |

Andando (`--hold ArrowRight`): 55,3 quadros por segundo, p95 33,3 ms, 129 sprites tocados de
169 por lista (a câmera andando muda mais coisas, como se espera). Testes: `npm test` 422/422 e
os da ilha de caminhada, suprimento, terreno e água passando.

### OT-02 · terceiro pedaço: o pintor só olha o que está na tela (31/12/2026)

- **O pintor 2D da cena** (`drawScene`, ~350 props desenhados por repintura, ~50 repinturas/s)
  percorria `s.packProps` inteiro — 2.796 props na ilha — e só depois perguntava `seen(x,y)` se
  cada um estava na tela. O índice por quadrantes de 16 tiles (`propsNear`) já existia, mas só
  era usado pela miniatura do título (`indexed`). Agora o jogo também passa `indexed:true`: o
  pintor olha **os props que a câmera alcança** (com a mesma margem de 6 tiles do `seen`), na
  ordem original (o empilhamento das sobreposições é o mesmo). Novo contador
  `perf.propsScanned`.
- **`dressFires`** (camp-art.ts) devolvia um mapa novo com uma lista nova de 2.796 props a cada
  chamada — a cada quadro — só porque algum prop é uma fogueira, mesmo quando a fogueira estava
  no mesmo estado. Agora só devolve mapa novo se alguma fogueira realmente mudou de desenho; o
  mesmo mapa mantém o índice por quadrantes válido. **`dressRegrow`** trocou uma busca
  (`rules.find`) por prop por uma tabela montada uma vez por chamada.

Medido no mesmo cenário (parado, 1080p, 10 s, placa real), quatro execuções:

| Medida | Antes | Depois |
|---|---:|---:|
| Props olhados por repintura | 2.796 (o mapa inteiro) | **314–315** |
| Quadros por segundo | 51,8 · 56,6 · 51,5 | 44,4 · 51,5 · 56,2 · 57,7 (mediana ~54) |
| Quadro mediano / p95 | 16,7 ms / 17–33 ms | 16,7 ms / 17–50 ms |

Andando (`--hold ArrowRight`), três execuções: 48,7 e 50,6 quadros por segundo (uma terceira
deu 30,8 com p95 83 ms — outro trabalho rodava no mesmo PC), 140–155 props por repintura.
Testes: `npm test` 422/422 e os da ilha de caminhada e terreno passando; 0 erros de JS nas
medições.

Falta da OT-02: a montagem da lista de coisas entregue à tela (~350 itens criados por entrega).

### OT-02 · quarto pedaço: a lista do mundo é reaproveitada (31/12/2026)

Antes, cada repintura criava **um objeto novo para cada coisa entregue à tela** — 163 objetos por
repintura na última medição válida (2.533 por segundo). Agora a lista de cada tela guarda o que já
foi entregue, por chave, e a repintura seguinte **escreve por cima do mesmo objeto**: posição,
tamanho, ângulo, profundidade, transparência e bandeira. Os campos que só existem em alguns casos
(recorte, ângulo e pivô, copa sobre a neblina, brilho de fogueira, `play`, `flip`, `flash`,
`sampling`, `keep`, `version`, `dusk`, `canopy`, `overFog`) são limpos quando deixam de existir,
para nada sobrar de uma repintura anterior.

- `packages/studio/canvas.ts`: `list()` olha a lista anterior daquela tela (`WeakMap` por tela, com
  um contador de turno para saber o que foi usado agora) e chama `refill()` quando a chave volta.
  Trocar de mapa esvazia o guardado; um guardado muito maior que a lista perde o que não foi
  listado agora. Os tiles das camadas passaram pelo mesmo caminho (antes eram empurrados direto).
- Continuam ganhando objeto novo, como o pedido manda: **moradores, bichos, fogueiras e o que cai
  ou é armado** (chaves `a:`, `ah:`, `as:`, `do:`, `fire:`, `tent:`, `fall:`), além das marcações
  (`world.marks`), montadas como antes.
- Contador novo em `packages/core/perf.ts`: `worldItemsMade` — quantos itens precisaram de objeto
  novo. `worldItems` continua contando o que é entregue à tela (a lista continua completa, com o
  mesmo número de coisas); a diferença entre os dois é o que foi reaproveitado.

Medido no mesmo PC do autor (Windows 11, AMD Radeon, ANGLE/Direct3D 11, Chromium 151, 1920×1080,
DPR 1, jogo novo, 10 s, placa real), **no mesmo código**: o "antes" é este mesmo build com o
reaproveitamento desligado (uma linha trocada e restaurada em seguida), para não misturar com o
trabalho de outras frentes que entrou desde o relatório de `0446acf` — a lista de hoje tem ~516
itens por entrega, não os 163 de então.

| Medida (parado, 1080p, 10 s) | Antes (reuso desligado) | Depois (reuso ligado) |
|---|---:|---:|
| Itens novos por segundo (`worldItemsMade`) | 12 745 | **49,7 · 28,4** |
| Itens novos por repintura | 516 | **2,3 · 1,5** |
| Itens entregues por segundo (`worldItems`) | 10 991 · 13 313 | 11 075 · 9 472 |
| Itens por lista | 516 nas duas | 515 · 488 |
| Sprites tocados por segundo (`spritesTouched`) | 1 441 · 1 705 | 1 439 · 1 188 |
| Quadros por segundo | 17,5 · 21,5 | 17,9 · 17,6 |
| Quadro mediano / p95 | 33,4–33,9 ms / 116,6–133,4 ms | 33,5 ms / 133,4 ms nas duas |
| Erros de página | 0 | 0 |

Leitura honesta: **o trabalho de montar a lista caiu 99,6%** (de ~12,7 mil objetos novos por
segundo para ~30–50 — só moradores, fogueiras e o que entra na tela). O que é entregue à tela
(`worldItems`) e o que a tela toca de sprites (`spritesTouched`) ficaram iguais, como devia: a
lista continua completa e com o mesmo conteúdo. O tempo de quadro não mexeu neste cenário — a
máquina estava dividida com outro trabalho no mesmo momento, e o ganho aqui é de alocação (menos
lixo para o coletor), não de desenho. `tools/play-bench.py` passou a publicar `worldItemsMade`.

Testes: `npm test` **718/718**, `tsc --noEmit` limpo, `npm run build` ok. Relatórios em
`play-benchmark.json` (depois) e `backups/play-benchmark-antes.json` (antes).

### OT-03 · o pico da tela de título (31/12/2026)

O pico de 513 MB vinha da **tela de título**, que desenha a ilha inteira em miniatura: o cache
segurava ~119 pedaços ao mesmo tempo. Duas frentes, de duas IAs no mesmo arquivo:

- **LOD de vista distante e teto duro do cache** (`a1a040e`, Oráculo): o pedaço nasce no tamanho
  do LOD (vista próxima, nível 0, é exatamente como antes) e o `trim` passou a ser um teto duro
  que sai do menos usado até caber, pulando só a tela atual (protegida) — era ele que parava no
  primeiro pedaço recente e deixava o pico passar do orçamento.
- **Prontidão por pedaço** (`cac33a1`, este trabalho): o `slot` usava uma contagem global de
  imagens carregadas — qualquer imagem do projeto chegando invalidava TODOS os pedaços. Agora
  cada pedaço guarda a prontidão só das imagens que **ele** usa.

Medido no mesmo cenário (parado, 1080p, 10 s, placa real), duas execuções:

| Medida | Antes | Depois |
|---|---:|---:|
| Pico do terreno (tela de título) | 513 MB | **159,7 MB** (duas vezes) |
| Terreno guardado em jogo | 52–54 MB | 152–157 MB (19 pedaços) |
| Quadros por segundo | 51,8 · 56,6 · 51,5 | 57,8 · 51,4 |
| Abrir o jogo | 10,9–11,7 s | 8,4–11,6 s |

O pico caiu 69%, mas o **guardado em jogo subiu** (19 pedaços com ~8 MB cada): o LOD guarda
versões de níveis diferentes e/ou pedaços maiores que os ~15 de antes. Fica como próximo passo
da OT-03: descartar a versão de LOD que deixou de ser a da vista (por lugar, não só por
orçamento) e recontar o guardado. Testes: `npm test` 422/422, `tsc` limpo, 0 erros de JS.

### OT-03 · conferindo o "guardado em jogo" (31/12/2026)

Duas correções e um acerto de contas:

1. **`dropOldLevels`** (`ground-cache.ts`): um lugar da tela tem um nível de LOD só. Quando o
   zoom troca de nível, a imagem antiga do mesmo lugar sai na hora, em vez de esperar o teto
   do cache apertar. Medido no cenário parado: não muda (não havia versão antiga sobrando na
   tela de jogo); é rede de segurança para quem muda o zoom.
2. **A conta mudou.** `perf.groundBytes` agora é a **conta unificada** do LOD
   (`pieceBytes`: CPU + cópia da tela/GPU ×2 + máscaras + `groundAuxBytes`), não só os bytes
   dos canvases como antes. O "52–54 MB" de antes era só canvas; o "152–157 MB" de agora é a
   conta unificada. Em canvas de verdade: ~70 MB agora (33 pedaços) contra 52 MB (15 pedaços).
   Não houve triplicação — houve mudança de régua.
3. **Os 33 pedaços em jogo são o teto sendo usado de propósito.** Medido com o leitor da
   página (título → jogo, 1080p, placa real): título 65 pedaços / 91,5 MB (31,3 MB no LOD 2 e
   54 MB no LOD 0 vindo da abertura); jogo 33 pedaços / 159,5 MB, sendo 139,5 MB no LOD 0
   (~29 pedaços: a tela mais o anel de aquecimento para a câmera não engasgar ao andar) e 7 MB
   de um pedaço antigo do título. `groundEvicted` = 76: o descarte trabalha.

Se o criador quiser menos memória em jogo, é uma decisão de orçamento: `GROUND_BUDGET` em
`packages/core/ground-lod.ts` (hoje 160 MB unificados). Menos teto = menos anel aquecido =
mais pintura ao andar. O pico (tela de título) não muda com isso.


## Perfis gráficos e custo de renderização (31/12/2026)

Em **Configurações → Desempenho**, o perfil **Rápido** usa resolução 65%, 30 FPS, imagem leve, sem sombras projetadas nem luzes de postes/fogo, movimento reduzido e clima reduzido. **Equilibrado** (padrão) usa 85% e 60 FPS; **Qualidade**, 100% e 60 FPS. Cada controle é independente: 50/65/85/100% na resolução, 30/60 FPS, sombras do sol/nuvens, imagem leve/nítida, luzes e os controles de movimento e clima. As preferências existentes são preservadas; os novos campos recebem valores padrão. Nenhuma escolha altera regras, relógio, moradores ou saves.

A resolução é aplicada à superfície real do Phaser (incluindo DPR, limitado a 2 e com **teto de 1,5×** em telas de alta densidade desde 31/12/2026, decisão do criador — ver "Fase Final do plano visual"), não à área CSS nem ao HUD; 65% representa 42,25% dos pixels de 100%, e 50% representa 25%. A taxa limita o trabalho visual do Studio e o renderizador Phaser, sem executar quadros atrasados. A simulação continua no seu próprio intervalo. O título respeita a imagem leve e o movimento reduzido sem precisar reabrir o jogo.

O renderizador reutiliza a geometria, referências e hashes de cada recorte enquanto as matrizes de terreno, curvas e caminhos permanecem iguais; animação, imagens carregadas, maré e umidade continuam avaliadas. O aquecimento especulativo usa apenas espaço livre: não expulsa blocos guardados para repintá-los sem movimento da câmera. A preparação de texturas durante a abertura é limitada por tempo após a espera de prontidão, e o Phaser descansa sob o título assim que estiver pronto.

Medições de FPS dependem de GPU, resolução e cenário. Use `tools/play-bench.py` para medir p95, FPS e contadores no mesmo trecho antes/depois; não confundir a taxa escolhida com uma garantia de FPS.

Uma captura de CPU na partida mostrou custo repetido de frutas/trilhas de formiga e de nuvens de neblina. A apresentação de frutas guarda a imagem por até 150 ms (força atualização ao trocar mapa ou no draw explícito), sem alterar colheita ou regras. A névoa mantém corpo, cobertura e animação de revelação, descartando puffs fora da câmera antes de calcular trigonometria. A iluminação de fogueiras deixa de disparar repintura quando todas estão fora da câmera.

Teste exploratório no jogo real, partida nova, navegador Chromium isolado em 1280×720/DPR 1, janela de aproximadamente 7 s (não é benchmark de hardware final): anterior 24,8 callbacks de RAF/s, p95 66,7 ms; Equilibrado 30,9 callbacks/s, p95 66,7 ms, superfície 1088×612; Rápido 57,2 callbacks/s, p95 16,8 ms, superfície 832×468 e limite de render de 30 FPS. As árvores examinadas caíram de ~70,6 mil para ~21,1 mil (Equilibrado), cerca de 70% menos trabalho nesse contador. O relógio de jogo não fica preso ao limite de renderização. Não interpretar callbacks de RAF como frames efetivamente desenhados; o cenário e a GPU disponíveis podem mudar os resultados.

## Fase G — prado vivo em SpriteGPULayer e avaliação da Tilemap GPU Layer (31/12/2026)

Evidência local no jogo real (ilha, Chromium **com janela** dirigido pelo Playwright, GPU AMD Radeon
por D3D11, 1600×900, DPR 1, servidor `tools/play.mjs` na porta 5181; `settings.meadow` ligado com
densidade 0,34 e teto 9 000): `freedomPerf` mostrou **`meadowMembers: 6584` e `meadowBuilds: 1`**
depois de 9 s de jogo — a camada GPU do prado é montada uma vez e não é repovoada por quadro;
título pronto em 9,6 s e jogo em 4,9 s, sem erro de página. A geração das 6 584 folhas (mapa
192×192, 36 864 células) levou 31 ms em Node, fora do navegador. Um desenho da GPU por camada
(`SpriteGPULayer`), nenhum objeto por folha no display list do Phaser (`worldItems` e
`spritesTouched` ficam como antes do prado) e a camada só sobe de novo quando o mapa, a regra ou um
degrau do vento muda (`meadowWindStep`).

Tilemap GPU Layer avaliada numa fixture mínima de alta densidade (256×256 tiles = 65 536 células,
4096 px de chão, 800×600, câmera andando, mesma GPU): `TilemapGPULayer` fez 60,1 fps (pior quadro
16,8 ms) e o mesmo trecho pintado num canvas só — o que uma peça de chão nossa é — fez 60,1 fps
(16,8 ms). Sem ganho medível, e a API não reproduz o chão orgânico (um tileset de uma imagem por
camada, grade fixa, sem aro/emenda por material, água animada, chão vivo, curvas, LOD nem cache):
não foi adotada; o cache de peças fica. Auditoria completa em `docs/PHASER.md`.

## Fase Final do plano visual — desempenho e acabamento (31/12/2026)

O ajuste global de desempenho pedido pelo criador para depois de todas as melhorias. Três frentes
entraram neste dia, além da bateria de medição:

1. **Setas do vento no laboratório visual** (item que o plano deixou para o fim; `docs/WIND.md`):
   em **Efeitos → Visual → Avançado → "Setas do vento na prévia"** uma grade 9×6 de setas mostra a
   direção (0° leste, 90° sul), a força (tamanho da seta) e as manchas de rajada do perfil
   (`visualWindAt`/`visualWindVectors` em `core/visual-lab.ts`; desenho num canvas por cima da
   prévia em `studio/effects-view.ts`, sem cliques e escondido no "antes"). Conferido no Studio de
   verdade (Chromium com janela, GPU AMD, 640×448): setas desenhadas (13 354 pixels pintados),
   direção trocada para 20° muda o desenho (hash diferente), "Ver original (antes)" esconde as
   setas, "Voltar ao perfil (depois)" mostra de novo; nenhum erro de página.
2. **Orçamento de partículas** (`packages/core/particle-budget.ts`): teto global de 40 000 e teto
   por camada decorativa — folhas do prado 16 000, pólen/vagalumes 12 000, **chuva 900 gotas
   vivas**, faíscas de estrela 260, chuva do canvas de reserva 460/260 e receita `weather.set` 180
   (o mesmo teto de `effectLimits`). O palco do Phaser (`SkyScene`: emissor de chuva, faíscas,
   pólen/vagalumes, prado) e a chuva de reserva (`studio/weather-fx.ts`) leem desse orçamento em
   vez de números soltos; `rainBurstCount` limita as gotas por rajada pela duração da queda e pelo
   clima reduzido. Teste `tests/particle-budget.test.ts`.
3. **`tools/play-bench.py` acompanhou o fluxo atual do jogo**: o "Novo jogo" agora abre a escolha
   de ilha e só "Começar" abre o jogo; a ferramenta clica "Começar" quando existe (projetos sem
   esse diálogo seguem iguais), tenta o "Novo jogo" de novo se o botão ainda não está pronto, e só
   mede depois que o mundo está na tela de verdade (`worldListings > 0`, sem carregamento nem
   introdução).

### Bateria medida (mesmo PC do autor, GPU real, ilha nova, 10 s por execução)

Windows 11, AMD Radeon (TM) Graphics (ANGLE/Direct3D 11), Chromium 151, janela 1920×1080, DPR 1,
projeto `Projects/island-demo/island-demo.freedom.json` (20,4 MB; leitura 219 ms, decodificação
20 ms), servidor `vite` do próprio jogo, partida nova (manhã, céu limpo). **O PC estava em uso por
outra IA no mesmo momento** (edição e testes no mesmo Windows) — por isso a variação entre
execuções; a mediana de quadro (p50) é o dado mais estável. Dez execuções da bateria + uma de
fumaça + duas com preferências do jogador (abaixo), todas sem erro de página.

**Parado, 1080p, DPR 1 (3 execuções)**

| # | FPS | p50 | p95 | p99 | Pior | Boot | Pilha JS | Terreno | Canvas | Erros |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 42,7 | 16,7 ms | 33,4 ms | 50,1 ms | 66,7 ms | 7,43 s | 308,8 MB | 153,1 MB (58 peças) | 6,7 MP | 0 |
| 2 | 40,8 | 16,7 ms | 50,0 ms | 66,7 ms | 100 ms | 4,91 s | 312,2 MB | 152,5 MB (57) | 6,7 MP | 0 |
| 3 | 51,8 | 16,7 ms | 33,4 ms | 50,0 ms | 66,7 ms | 7,49 s | 304,6 MB | 153,1 MB (58) | 6,7 MP | 0 |

**Andando (seta direita segurada), 1080p, DPR 1 (3 execuções)**

| # | FPS | p50 | p95 | p99 | Pior | Boot | Pilha JS | Terreno | Canvas | Erros |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 50,0 | 16,7 ms | 33,4 ms | 66,7 ms | 83,3 ms | 8,58 s | 293,4 MB | 159,2 MB (18) | 6,9 MP | 0 |
| 2 | 41,9 | 16,7 ms | 66,6 ms | 99,9 ms | 233 ms | 5,02 s | 207,3 MB | 159,2 MB (18) | 6,5 MP | 0 |
| 3 | 26,1 | 33,3 ms | 83,4 ms | 133 ms | 184 ms | 7,45 s | 307,6 MB | 159,2 MB (18) | 6,9 MP | 0 |

**Parado, 1080p, DPR 2 (tela a 200%, 2 execuções)** — ver "achado a 200%" abaixo

| # | FPS | p50 | p95 | p99 | Pior | Boot | Pilha JS | Terreno | Canvas |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 12,4 | 66,7 ms | 200 ms | 267 ms | 283 ms | 24,5 s | 215,4 MB | 159,0 MB (29) | 26,5 MP |
| 2 | 8,0 | 150 ms | 233 ms | 283 ms | 283 ms | 21,1 s | 299,8 MB | 159,0 MB (29) | 26,5 MP |

**Preferências do jogador a 200% (8 s, `qualbench`, mesma cena e GPU)**

| Perfil | FPS | p50 | p95 | Boot | Canvas |
|---|---:|---:|---:|---:|---:|
| Imagem leve (`quality=leve`), resto padrão | 12,2 | 83,4 ms | 166,6 ms | 9,96 s | 11,2 MP |
| Rápido (leve, 65%, 30 fps, sem sombras/lâmpadas, movimento e clima reduzidos) | 22,4 (limite 30) | 33,4 ms | 99,9 ms | 7,05 s | 8,7 MP |

**Tela de título / carregamento (`--keep-title`, 6 s, DPR 1, 2 execuções)**: 48,0 e 27,5 fps;
p50 16,7 ms; p95 33,4 e 83,4 ms; boot 8,74 e 6,66 s; terreno 81,9–83,7 MB; 7,4 MP.

**Trabalho por segundo (parado, 1080p)**: 12,3–21,9 mil itens de mundo entregues à tela por
segundo em ~28 listas/s; 1 825–2 854 sprites tocados por segundo; 147–180 cópias da simulação por
segundo; assinatura **14,8 caracteres por quadro**; 3,1 mil árvores verificadas por segundo; 12,6
mil posições de fruta; **0 peças de terreno pintadas por segundo** (só água, 7/s); 57–58 peças de
chão guardadas dentro do teto de 160 MB; tela do Phaser guardando 118–123 texturas, 558–593 coisas
e 104–109 folhas.

### Comparação com as referências do documento (mesmo PC, mesma ferramenta)

| Medida (parado, 1080p, DPR 1) | OT-00 (antes das otimizações) | Agora (Fase Final) |
|---|---:|---:|
| Quadros por segundo | 21,0 | 40,8 · 42,7 · 51,8 |
| Quadro mediano | 33,3 ms | 16,7 ms nas três |
| p95 | 149,8 ms | 33,4 · 33,4 · 50,0 ms |
| Pior quadro | 283 ms | 66,7 · 66,7 · 100 ms |
| Abrir o jogo | 19,9 s | 4,91 · 7,43 · 7,49 s |
| Árvores verificadas por segundo | 17 697 | 3 153 |
| Posições de fruta recalculadas por segundo | 70 789 | 12 612 |
| Caracteres de assinatura por quadro | 6 140 | 14,8 |
| Cópias da simulação por segundo | 722 | 147–180 |
| Terreno guardado / pico | 87,8 MB / 1 089 MB | 153 MB / 153 MB (teto de 160 MB) |
| Erros de página | — | 0 em todas as execuções |

Andando: 26,1–50,0 fps com p50 16,7 ms (33,3 em uma execução sob concorrência) contra 43,2 fps e
p95 50,1 ms na OT-00; as três execuções de agora incluem uma bem pior (26,1 fps, p95 83,4 ms) com
outro trabalho rodando no mesmo PC.

### Achado declarado: tela a 200% (DPR 2) piorou depois das fases visuais

A referência da OT-03 media 50,9 fps a 200% (contra 17,6 da OT-00). Hoje o mesmo cenário
(`--dpr 2`, 1920×1080, padrão Equilibrado) fica em **8,0–12,4 fps** (p50 66–150 ms; superfície de
26,5 MP, 4× os 6,7 MP de 100%); a tela de título abre em 21–24 s (contra 6–9 s a 100%).

**Sondas feitas depois (31/12/2026) para achar a causa** (mesmo PC, 8 s cada):

| Sonda a 200% | FPS | p50 | Canvas | Leitura |
|---|---:|---:|---:|---|
| Imagem leve, resto padrão | 12,2 | 83,4 ms | 11,2 MP | filtros desligados quase não mudam |
| `renderScale=50` (desenho a **1,0×** de tela) | 12,15 | 83,4 ms | 10,2 MP | desenhar metade dos pixels não resolve |
| leve + 50% + 60 fps + tudo desligado | 11,4 | 83,8 ms | 7,3 MP | o mínimo também fica em ~12 fps |
| Rápido (65%, leve, **30 fps** de teto, sem sombras/lâmpadas) | 22,4 | 33,4 ms | 8,7 MP | o que ajuda é o teto de 30 fps + leve |
| Página em branco com três camadas redesenhadas por quadro | 49 | 16,7 ms | — | a janela/composição em si aguenta |
| Perfil de CPU do jogo a 200% | — | — | — | 64% do tempo parado; nada em JS domina |

Leitura honesta: a 200% o custo **não** está no tamanho do nosso desenho (10 MP e 26 MP dão o
mesmo ~12 fps) e o trabalho de JS está parado dois terços do tempo — o limite está no trabalho de
GPU por quadro da janela 4× maior (a mesma cena a 100% roda a 40–52 fps), e o que realmente
recupera fluidez é **desenhar menos por segundo** (Rápido com 30 fps: p50 33,4 ms).

**Decisão do criador (31/12/2026): opção (a) aplicada — teto de resolução em telas de alta
densidade.** `renderPixelRatio` (`core/player-prefs.ts`) passou a limitar o desenho a
`MAX_RENDER_SCALE = 1.5` pixels por pixel da página: em tela de 200% o **Equilibrado** cai de 1,7×
para 1,5× e o **Qualidade** de 2,0× para 1,5×; **Rápido** (1,3×) e telas de 100%, 125% e 150%
ficam exatamente como eram (`tests/player-prefs.test.ts` cobre os oito casos). Resultado medido e
determinístico: superfície desenhada em tela de 200% caiu de **26,5 para 20,4 MP** (−23%; −44% no
preset Qualidade) e a pilha JS de 215–300 para 187–252 MB; em tela de 100% o canvas segue em
6,7 MP. **A fluidez a 200% não foi medida de forma confiável depois da mudança**: a outra sessão
que usa o mesmo PC estava com um navegador em ~9 núcleos (carga 91%) e até a cena a 100% mediu
11 fps naquele momento (contra 41–52 de antes) — as execuções "depois" a 200% deram 4,1 · 8,1 ·
6,8 fps com a leitura do arquivo do jogo levando 4,2–8,3 s (contra 1,9–2,2 s nas de antes), e
ficam registradas como **não conclusivas**. Pelas sondas acima, o esperado é ganho pequeno (no
máximo ~20% menos pixels por quadro).

**Decisão final do criador (31/12/2026): a tela a 200% fica como está.** O teto de 1,5× fica
aplicado e **não** se abre o perfil Rápido automaticamente em tela de 200% — o Rápido continua
escolha manual no menu (foi o que a sonda mostrou chegar a 22–30 fps, registrado como opção, não
como tarefa). Assunto fechado. Em 1080p/DPR 1 — o caso do PC do autor — o padrão está bem (p50
16,7 ms).

### O que ainda falta medir (limite desta bateria)

Ficaram fora desta medição, por dependerem de roteiro de cena: zoom perto/longe, dois campos de
flores, costa e água, manhã/pôr do sol/noite com fogueira e lampiões, chuva/tempestade/rajadas,
mar cristalino, lua cheia, interiores, trocas rápidas de clima/horário/zoom, 20 transições
interior/exterior, 30–60 min de navegação com save/load e estresse de moradores/bichos. O que foi
medido: ilha nova (manhã, céu limpo) parado e andando, 100% e 200%, dois perfis de qualidade a
200% e a tela de título. Capturas de imagem: as do antes estão nos backups locais do PC e as do
depois nas fases (`VISUAL_VIVO.md` do jogo e `backups/final-lab-wind.png`); não entrou vídeo.

### Regressão nesta rodada

- Motor: `npm test` **717/717**, `tsc --noEmit` limpo, `npm run build` ok.
- Ilha: `node --test Projects/island-demo/tests/*.test.ts` → **233 testes, 203 passam, 30 falham**.
  As 30 são de conteúdo/jogo (travas das ferramentas de cristal/aurora/bronze, lacunas do catálogo
  de diálogos, "não está disponível para colocar", economia/armazém, colheita/colmeia, bolsos,
  prateleiras, dinheiro da estação) — o mesmo tipo de falha que a OT-05 já registrava (mel/colmeia
  e "Faltam 10 moedas" na estação) somado às mudanças de conteúdo recentes; nenhuma é de
  visual/desempenho.
- Nenhuma execução bem-sucedida do jogo real teve erro de página.

## Peso do pacote — o que o jogador baixa (01/01/2027)

Medir: `npm run build` e depois **`npm run peso`** (`tools/peso.ts`). Ele lê `dist/assets`, mostra
cada pedaço em KB bruto e em **gzip** (que é o que viaja de verdade) e separa o que é do jogo do que
é do Estúdio.

| Pedaço (play.html) | Bruto | gzip | Quem é |
|---|---:|---:|---|
| `renderizador-*.js` | 1 527 KB | 418 KB | Phaser 4 (pacote já minificado) |
| `sim-view-*.js` | 1 296 KB | 482 KB | motor + regras do jogo |
| `sim-view-*.css` | 153 KB | 30 KB | aparência do jogo |
| `zod-*.js` | 101 KB | 29 KB | validação de dados |
| `play-*.js` | 2 KB | 1 KB | entrada do jogador |
| **Total do jogador** | **3 078 KB** | **960 KB** | |
| `main-*.js` (Estúdio) | 219 KB | 79 KB | **não** baixa no jogo |

**O que foi feito:** o renderizador e o zod saíram para pedaços próprios (`manualChunks` em
`vite.config.mjs`). O total não cai — passa de um pacote de 3 282 KB para 3 433 KB brutos — mas o
ganho é de **cache**: quando o motor ou o jogo mudam, o jogador baixa ~1,4 MB em vez de 3,3 MB
(≈ 470 KB gzip a menos por atualização), porque o renderizador fica guardado no navegador.

**Renderizador: o pacote já minificado do Phaser (01/01/2027).** O build lia o ESM cru do Phaser
(`phaser.esm.js`, 9,3 MB) e o esbuild do Vite o reduzia para 1 906 KB. O Phaser publica também
`dist/phaser.esm.min.js` (1 525 KB; conferido: **os mesmos 47 exports** e as mesmas classes do ESM
cru) — que o Vite não achava porque o `exports` do pacote não expõe esse arquivo. `vite.config.mjs`
passou a apontar `phaser` para ele (por caminho de arquivo): o renderizador caiu de **1 906 → 1 527 KB
brutos** (431 → 418 KB gzip) e o total do jogador de **3 433 → 3 078 KB brutos** (965 → 960 KB
gzip). O ganho no comprimido é pequeno (o gzip já aproveitava a repetição); o ganho no bruto é de
~380 KB, que é o que o navegador analisa e guarda em memória. Prova: `tests/bundle.test.ts`.

**Onde está o peso:** o renderizador é **50% do bruto / 44% do comprimido**. O pacote do jogador tem
212 arquivos e 2 411 KB de código-fonte; os maiores são `core/game.ts` (341 KB), `studio/sim-view.ts`
(225 KB), `runtime-phaser/game-hud.ts` (127 KB), `studio/canvas.ts` (75 KB), `studio/particles.ts`
(74 KB), `core/simulation.ts` (67 KB) e `core/daily.ts` (56 KB). Conferido pelo mapa de origem:
**nenhum** arquivo do Estúdio (editor) entra no pacote do jogador (o view antigo
`runtime-phaser/game.ts`, que já não entrava, foi apagado em 01/01/2027).

**Tentado e recusado, com número:** o minificador terser (`build.minify:'terser'`) baixaria para
3 357 KB brutos / 923 KB gzip (−4%) — mas o build passou de **44 s para 18 min 19 s**. Não vale;
ficou o minificador padrão (esbuild). Registrado para ninguém repetir a ideia sem saber.

**O que sobra como alavanca (não é trabalho de módulo):**

1. **Build por projeto** — montar um pacote próprio por jogo, deixando de fora o que ele não usa
   (hoje todos baixam o mesmo pacote). Medido em 01/01/2027: das 212 fontes do pacote, as opcionais
   pesam pouco (`core/fishing.ts` 6,6 KB, `studio/fishing-fx.ts` 5,8 KB, áudio inteiro 25,5 KB);
   o corte por projeto só fica grande depois que as regras de `game.ts` estiverem separadas (item 2).
2. **Enxugar o núcleo** — `core/game.ts` com 341 KB é o maior arquivo; separar por responsabilidade
   (item B4 do roadmap) abre caminho para cortar o que um jogo não usa. Em 01/01/2027 saíram
   `game-farm.ts` e `game-fishing.ts` (4 768 → 4 658 linhas no arquivo de regras).
3. **Renderizador** — o Phaser 4 publica o pacote completo (`phaser.esm.js`) e uma versão já
   minificada (`phaser.esm.min.js`, adotada em 01/01/2027). Não há build modular nos exports; um
   build enxuto próprio é decisão maior e precisa de teste em navegador de verdade.

