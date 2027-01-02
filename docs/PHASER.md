# Phaser — referência e política de atualização

Versão fixada e estável verificada em 27/12/2026: Phaser 4.3.0 (Arrakis). O FreeDOM permanece 2D. World3D foi incluído no Phaser 4.3 em dezembro de 2026 como Game Object 3D WebGL para cenas pequenas, sem física própria, loader de modelos ou animação esquelética. Avaliar World3D, Three.js ou Godot futuramente apenas com nova aprovação (não instalar/adotar agora). Ver [ROADMAP.md](ROADMAP.md) e [guia oficial](https://phaser.io/oss/docs/phaser/concepts/gameobjects/world3d).

## Skills oficiais — instalação automática

As 33 skills oficiais acompanham o pacote npm e têm metadados de versão. `npm ci` executa postinstall (`tools/sync-phaser-skills.mjs`) que valida a versão e copia documentação oficial para `.agents/skills/` (Codex) e `.claude/skills/` (Claude Code). Cópias geradas e cache ficam fora do Git. Preserva skills autorais e recusa conflito com instalação manual sem marcador. `npm run phaser:skills` sincroniza manualmente; se scripts npm estiverem desativados, execute esse comando. Os nomes de skills próprias devem começar por freedom-. A versão instalada, não o repositório upstream em main, é autoridade de API. Ler phaser4-core + skills específicas; evitar versões misturadas. Reiniciar/reabrir sessão de agente se necessário para detectar novas skills.

## Biblioteca de referências

Além do índice oficial (abaixo), consultar [70 referências técnicas externas](REFERENCIAS-EXTERNAS.md) com `npm run phaser:references -- --external <termos>`. Sem rede, sem adicionar dependências, sem refazer o índice oficial. O catálogo externo é curado e pesquisável por domínio/termos; licença e compatibilidade exigem confirmação antes de uso.

- [Portal Phaser 4](https://phaser.io/phaser4), [documentação e API](https://phaser.io/oss/docs/phaser), [tutoriais](https://phaser.io/tutorials), [exemplos](https://phaser.io/oss/examples).
- [Skills oficiais](https://github.com/phaserjs/skills), [código do framework](https://github.com/phaserjs/phaser), [changelog](https://phaser.io/download/release/v4.3.0/changelog), [releases](https://github.com/phaserjs/phaser/releases).
- [Repositório de exemplos](https://github.com/phaserjs/examples): o código é MIT; os assets NÃO são licenciados em conjunto. Não baixar/copiar assets, música, jogos ou níveis protegidos. Usar código como referência para módulos originais, verificando licença e versão.
- O [skill específico do repositório de exemplos](https://github.com/phaserjs/examples/tree/master/.agents/skills/phaser-examples) orienta contribuições naquele repositório; a skill FreeDOM freedom-phaser-references adapta a pesquisa e o playtest sem importar regras ou assets inadequados. Sandbox, livro Interphase reescrito para v4.3 e guias de renderização/loader/scenes são boas fontes de estudo. Não instalar editor proprietário nem jogo de exemplo como dependência do FreeDOM.

Portal lista 317 tutoriais e 2.762 exemplos em 27/12/2026. A coleta local percorreu as três áreas (Game Mechanics, Guides, World3D), obtendo 325 URLs (inclui categorias) e 3.372 caminhos JS no índice upstream (inclui testes/exemplos não necessariamente apresentados no portal).

`npm run phaser:references -- camera` busca no índice local ou no snapshot inicial, e tenta atualizá-lo se tiver mais de sete dias. `npm run phaser:references -- --refresh` força atualização; `--offline` evita conexão. O índice contém caminhos e URLs, não código executado nem assets. Quando for necessário, abrir exemplo/tutoriais específicos (botão For your agent) e consultar os tipos e skills locais. A lista curada está em docs/phaser-reference-topics.json.

## Referências prioritárias por etapa

| Área | Referência oficial | Uso no FreeDOM |
|---|---|---|
| Eventos | [Branching Dialogue](https://phaser.io/tutorials/game-mechanics/branching-dialogue), [Persistent Consequences](https://phaser.io/tutorials/game-mechanics/persistent-consequences), [Quest Log](https://phaser.io/tutorials/game-mechanics/quest-log-journal) | grafos de diálogo, flags, log de eventos |
| Editor de cenários | [Level Editor](https://phaser.io/tutorials/game-mechanics/level-editor), [Isometric View](https://phaser.io/tutorials/game-mechanics/isometric-view), [Fog of War](https://phaser.io/tutorials/game-mechanics/fog-of-war) | edição/teste não destrutivos, seleção, oclusão |
| Entidades | [Grid Movement](https://phaser.io/tutorials/game-mechanics/grid-tile-movement), [Needs and Moods](https://phaser.io/tutorials/game-mechanics/needs-and-moods), [Use-Based Growth](https://phaser.io/tutorials/game-mechanics/use-based-growth) | movimento, necessidades, habilidades por prática |
| Ordens | [Indirect Control](https://phaser.io/tutorials/game-mechanics/indirect-control), [Unit Production](https://phaser.io/tutorials/game-mechanics/unit-production), [Logistics](https://phaser.io/tutorials/game-mechanics/logistics-and-routes) | filas, papéis, reservas e transporte |
| Simulador | [Farming](https://phaser.io/tutorials/game-mechanics/farming-and-growing), [Production Chains](https://phaser.io/tutorials/game-mechanics/production-chains) | cultivo, estágios, sazonalidade, produção |
| Gráficos | [Shader Guide](https://phaser.io/tutorials/guides/shader-guide), [Filters](https://www.phaser.io/oss/examples/v4.3.0/filters) | filtros, luz, sombras, transições, efeitos, qualidade |
| Input/UI | catálogo de exemplos (Camera, Input, Scale Manager, Scenes, Animation) | foco, controle, escala, atalhos, HUD, minimapa |
| Desempenho | catálogo Pools/Renderer/Tilemaps/Textures, skills custom-rendering e groups-and-containers | pooling, GPU layers, atlas, culling, render textures, medição |
| 3D futuro | [World3D](https://phaser.io/tutorials/world3d) | primitivas, OBJ, hierarquia, materiais, billboards, luz/sombras, controles |

## Novidades 4.3 que merecem avaliação (não são módulos implementados)

Follow de câmera independente da taxa de frames (já adotado com lerp e bounds); timelines aguardam tweens finitos; Graphics/Shapes com SDF no WebGL (melhor geometria); Sprite GPU Layer/Tilemap GPU Layer para benchmarking de grande volume; mudança dos limiares/centro de inércia Matter (evitar assumir compatibilidade física). Filtros seletivos, máscaras, gradient map, displacement, glow, shadows e normal tools são candidatos ao estúdio de efeitos. API e regras precisam ser verificadas contra a versão instalada; para 3D aguardar roadmap.

## Fase G — tecnologias Phaser: auditoria e adoção (plano visual, 31/12/2026)

Versão conferida: Phaser 4.3.0 (Arrakis, a fixada no `package.json`). Skills oficiais lidas na
instalação (`phaser4-core`, `v4-new-features`, `sprites-and-images`, `tilemaps`,
`game-object-components`, `custom-rendering`); nenhum asset nem código dos exemplos externos foi
copiado. Adoção só onde houve ganho real; o que não reproduziu o desenho atual ficou como estava.

| Tecnologia | Onde vive hoje no FreeDOM | Decisão nesta rodada |
|---|---|---|
| Particle Emitter (emissores e zonas) | chuva (`stage-fx.ts` SkyScene), fogueiras (`fire-fx.ts`), brasas (`effects.ts`/`visuals.ts`) | Revisado: já usa emissores do Phaser com pools e parâmetros, sem física por partícula. Mantido. |
| Glow, Bloom, GradientMap, vinheta | `map-stage.ts` (`grade`, `vignette`), `pen.glow` | Revisado: pipeline seletivo já existente (limiares e rampas por horário). Mantido. |
| Displacement, Mask/Stencil, CaptureFrame | shaders próprios de água e calor (`shaders.ts`, filtro `heat`), máscaras em `materials.ts`, fotos por `CaptureFrame`/DynamicTexture | Revisado: já em uso pontual; nenhum filtro de tela inteira novo. Mantido. |
| Shadow e Normal Maps | `normal-textures.ts` e o teste de relevo de um morador (`map-stage.ts`), sombras solares no desenho | Revisado: já existentes; arte normal por material fica fora desta rodada. |
| **Sprite GPU Layer** | vagalumes e pólen (`pen.ambient`, `stage-fx.ts`); **novo:** folhas do prado (`pen.blades`) | **Adotado.** Nova camada decorativa do prado: ver abaixo. |
| **Tilemap GPU Layer** | — | **Avaliado e não adotado** como camada do chão: ver abaixo. |

### Prado vivo — SpriteGPULayer decorativa (adotada)

- `packages/core/meadow.ts` (puro, determinístico): `meadowRulesOf` lê `settings.meadow` do projeto
  (opt-in; sem ele nada muda), `meadowBlades` gera as folhas do mapa inteiro só nas células dos
  materiais listados (densidade, tamanho, opacidade, cores, teto; acima do teto as folhas são
  espaçadas por igual) e `meadowWindStep` arredonda o vento em 8 rumos × 5 forças.
- `packages/runtime-phaser/pen.ts`: `Pen.blades(group, key, build, alpha)`. `stage-fx.ts` desenha
  o atlas `meadow-blades` (três tufos em branco/cinza, tingidos por folha) e mantém uma
  `SpriteGPULayer` por grupo; a rotação é animada pelo shader em volta do pé da folha
  (`rotation: {base: lean, amplitude: sway, ease: Sine.easeInOut, yoyo, loop}`), sem trabalho por
  quadro. `map-stage.ts` põe a camada na `bandDepth(1.5)`: acima da sombra no chão (banda `flat`)
  e abaixo do que se põe sobre o chão (`under`) e do que está de pé — árvore, casa e morador
  cobrem as folhas, e o multiplicativo da noite escurece o prado junto com o resto.
- `packages/studio/particles.ts`: monta a chave (mapa, regras, degrau do vento, movimento ligado)
  e chama `pen.blades`; o vento vem do campo compartilhado (`windAnswer(rules, 'grama', amostra)`,
  docs/WIND.md). Com movimento reduzido, `sway = 0` (só o repouso inclinado). Qualidade `leve` e
  vista muito longe não montam. Sem WebGL (`blades` devolve `false`) nada é desenhado à mão: as
  folhas são enfeite a mais, nunca substituem a arte do mapa — não há legado paralelo.
- Contadores `perf.meadowMembers` e `perf.meadowBuilds` (aparecem em `freedomPerf`).
- Medido na ilha (31/12/2026, GPU AMD Radeon por D3D11, Chromium com janela, 1600×900): 6 584
  folhas nas células de `ilha:grama` e `chaos:grama-clara`; geração em 31 ms uma única vez
  (`meadowBuilds: 1` em 9 s de jogo); título pronto em 9,6 s e jogo em 4,9 s; nenhum erro de página.

### Relevo com luz — normal maps nos objetos do mapa (genérico, opt-in)

- `packages/core/relief.ts` (puro): `settings.relief` do projeto — `enabled`, `intensity` geral,
  `categories` (força por família: pedra, madeira, telha…), `materials` (`id`, `normal` dentro do
  `media/` do jogo, `category`, `intensity`, `arts`) e `lights` (`radius` e teto `max` de objetos
  acesos). `reliefPlan` resolve a força final (material × família × geral × escala do laboratório);
  `reliefNotes` aponta arte repetida em dois materiais e família sem força própria; `flattenNormal`
  achata o relevo sem gerar outra arte.
- `packages/studio/canvas.ts` põe `art` em cada peça listada: o id da folha quando é a folha inteira
  (`rocha-musgosa-cinza`) ou `folha#x,y,w,h` quando é um quadro (`props#0,0,2,3`). É por ele que o
  relevo casa — várias artes podem vestir o mesmo material e dividir um mapa só. **Casas (01/01/2027):**
  cada peça da casa (`house-art.ts`, `Bit.name`) leva o nome da arte de origem —
  `telhado_telha`, `parede_pedra`, `porta_*`, `janela_*`, `chao_*` e o enfeite de quintal — então
  telhado e parede (31 mapas de família em `media/normal/casas/`) acendem no mapa junto com a rocha e
  o carvalho. Papel de parede interno e vidro ficaram fora: o papel só vive na tela do cômodo, que
  não tem luz.
- `packages/runtime-phaser/map-stage.ts`: `stage.relief(look)` (arte → mapa + força, alcance e teto).
  O mapa (já achatado pela força) entra na textura da arte **uma vez**; as luzes da noite
  (`light.lamps`: fogueiras, lampiões, lamparina na mão) viram luzes do Phaser (até 6, as mais
  fortes) e só os sprites dentro do alcance de uma delas trocam para o pipeline com luz, no máximo
  `max` por vez; o resto continua com a tinta de sempre. A luz ambiente do Phaser é levantada para
  o sprite manter a cor, e a camada da noite (`light-fx.ts`) continua multiplicando por cima — as
  duas não brigam pelo escuro. Sem noite, sem luz ou com `enabled:false` nada é aceso. Contador
  `stage.relief` em `freedomPerf`.
- `packages/core/visual-lab.ts` + `effects-embed.ts`: **"Força do relevo"** (0–200%) no perfil
  visual; o jogo usa como escala do `reliefPlan`; qualidade `leve` desliga o relevo.
- `tools/relief-shots.py`: fotos de aprovação num jogo de verdade — sonda copiada em `backups/`
  (fora do Git) com hora, céu, relevo e luz de teste; `--relief off` é o "antes"; `--measure`
  guarda FPS e quadros; `--dpr 2` mede a 200%.
- Medido na ilha (01/01/2027, Chromium com placa de verdade e janela, 1920×1080, noite da ilha com
  duas luzes de teste ao lado de uma rocha e de duas árvores; a mesma cena com e sem relevo):

  | Caso | fps | p50 | botão a botão | objetos na tela | acesos | telas | chão |
  |---|---|---|---|---|---|---|---|
  | 100%, relevo ligado | 15,6 | 50 ms | 9,6 s | 490 | 4 | 6,7 MP | 158 MB |
  | 100%, relevo desligado | 11,8 | 83 ms | 11,3 s | 490 | 0 | 6,7 MP | 152 MB |
  | 200%, relevo ligado | 4,0 | 283 ms | 34,2 s | 490 | 4 | 20,4 MP | 158 MB |
  | 200%, relevo desligado | 3,1 | 350 ms | 44,5 s | 490 | 0 | 20,4 MP | 158 MB |

  A diferença entre com e sem relevo fica dentro do barulho de uma medida para a outra (o "com"
  saiu até mais rápido nas duas resoluções): o relevo não criou objeto nenhum (490 antes e depois),
  só pôs 4 sprites no pipeline com luz, e a memória extra é a cópia achatada do mapa (um bitmap do
  tamanho da arte, uma vez). Quem pesa a 200% é o chão, que já existia (6,7 → 20,4 MP de tela).
  Em software puro (sem placa) a cena inteira cai para 0,3–0,4 fps com ou sem relevo.

  **Segunda medida (01/01/2027, noite da ilha, uma luz de teste em 82,144, zoom 4, 8 s de
  quadros, placa de verdade):** relevo desligado 28,4 fps (p50 16,7 ms); relevo ligado 4,7 fps
  (p50 217 ms) com `stage.relief: 0` — nenhum sprite aceso. A queda não veio de sprite aceso, e
  na mesma máquina havia outra sessão trabalhando, então o número ainda não fecha com a medida de
  31/12 (que deu com e sem relevo dentro do barulho); **fica anotado como a conferir** antes de
  ligar as próximas famílias.

  **Terceira medida — conferência da divergência (02/01/2027, mesma sonda e mesma cena: ilha,
  noite às 23h, céu limpo, zoom 4, 8 s de quadros, 1920×1080 DPR 1, placa de verdade):** quatro
  cenários, repetidos. A = relevo desligado e sem luz de teste; B = relevo ligado e sem luz;
  C = relevo desligado e com a luz de teste em 82,144; D = relevo ligado e com a luz.

  | Cenário | fps (cada rodada) | mediana | p50 (cada rodada) |
  |---|---|---:|---|
  | A · relevo off, sem luz | 5,5 · 8,3 · 11,6 | 8,3 | 150 · 117 · 100 ms |
  | B · relevo on, sem luz | 6,9 · 6,0 · 8,0 | 6,9 | 167 · 200 · 133 ms |
  | C · relevo off, com luz | 10,5 · 7,5 · 8,2 · 7,7 | 7,95 | 100 · 150 · 133 · 150 ms |
  | D · relevo on, com luz | 7,1 · 6,9 · 11,3 · 8,6 | 8,25 | 150 · 167 · 100 · 133 ms |

  De dia (12h, mesmo zoom e mesma sonda): relevo off 10,4 fps (p50 83 ms), relevo on 8,0 fps
  (p50 150 ms). `stage.relief` ficou em 0 em todas as rodadas (nenhum sprite aceso) e a cena tinha
  os mesmos 488–490 objetos com e sem relevo. **Leitura:** o efeito do relevo fica em 1,0–1,4× o
  tempo de quadro — menor que a variação da mesma configuração rodada duas vezes (5,5 a 11,6 fps,
  2,1×), com a máquina entre 32% e 96% de carga por outra sessão trabalhando (o boot da mesma cena
  levou de 5,7 s a 84 s). **A queda de 6× (28,4 → 4,7 fps) não se reproduziu** e o próprio registro
  dela diz que havia outra sessão na máquina; pelo código também não há trabalho por quadro com
  nada aceso: o relevo veste a textura uma vez por arte (`attachNormal`), os mapas achatados ficam
  em cache por mapa e força, e a varredura das luzes (`lightRelief`) passa pelos objetos a cada
  140 ms. A divergência fica **esclarecida como contaminada por carga da máquina**, não pelo
  relevo; medida limpa continua exigindo a máquina sem outra sessão pesada (anotado como limite).
  Os contadores de cada rodada ficaram em `medicoes/relevo-02-01-2027/` e as fotos em
  `saida/relevo-*.png` (pasta local, fora do Git) — relevo desligado × ligado, na mesma cena.

### Lua cheia — um pouco mais de cor (criador, 01/01/2027)

Na noite de lua cheia o céu já clareia e azula (`skyNow` em `sim-view.ts`) e o véu aditivo do luar
sobe (`canvas.ts`, 1,6× no azul). A pedido do criador, o que está de pé ganhou **um pouco mais de
saturação**: `canvas.ts` manda `light.saturate` (até 0,16, na medida do luar aceso) e
`map-stage.ts` aplica um filtro de cor na câmera (`addColorMatrix().saturate`), só enquanto o luar
estiver aceso; na prévia 2D o mesmo tanto entra no filtro de cada sprite. Fora da lua cheia, nada
muda.

### Tilemap GPU Layer — avaliação (não adotada)

- **O que a API oferece (4.3.0):** `map.createLayer(nome, tileset, x, y, true)` com um tileset de
  UMA imagem por camada, mapa ortogonal, até 4096×4096 células; ignora tinta, alfa e visibilidade
  de tile; edições só aparecem depois de `generateLayerDataTexture()`; desenha a camada como um
  quadrilátero só (sem culling, custo pela área da tela); LINEAR suaviza emendas e NEAREST
  (`pixelArt`) mantém pixel.
- **O que o chão do FreeDOM precisa:** formas orgânicas por material (`organic-border.ts`), aro
  suave e emenda por material (`blend`), textura espalhada (`spread`) e variantes por vizinhos,
  água animada com brilhos, maré e espuma, areia molhada, chão vivo (umidade e rachaduras), pontes
  e caminhos por curva, LOD por peça (1, 1/2, 1/4, 1/8) com histerese, cache LRU por orçamento de
  memória, camada distante de 1 px por célula e peça pintada em duas camadas (terra e água). Nada
  disso cabe num grid de tileset único; adotar significaria refazer o chão e perder o desenho
  aprovado.
- **Fixture de alta densidade (local, 31/12/2026):** página mínima com Phaser 4.3.0, grade de
  256×256 tiles (65 536 células, 4096 px), 800×600, câmera andando, GPU AMD por D3D11:
  `TilemapGPULayer` (classe `TilemapGPULayer2`) fez **60,1 fps, pior quadro 16,8 ms**; o mesmo
  trecho pintado num canvas só (o que uma peça de chão nossa é) fez **60,1 fps, pior quadro
  16,8 ms**. Sem ganho mensurável para o custo da vista: o chão em vista já são poucos
  quadriláteros grandes.
- **Decisão:** manter o cache de peças atual; nenhuma camada duplicada. Reavaliar só se o chão
  passar a ser um tileset puro sem formas orgânicas.

## Ciclo automático de atualização

1. Dependabot abre PRs npm semanalmente; `npm run check:phaser` verifica dist-tag estável.
2. Workflow `Phaser upstream references` semanal (segunda-feira) e manual: consulta npm, commits de skills e exemplos, URLs dos tutoriais e índice público de exemplos. Salva artifact pesquisável e cria/atualiza uma issue de novidades somente se a impressão digital mudar. Falhas preservam cache local e aparecem no Actions. Para receber avisos, acompanhar a issue/repo. Nenhuma autoexecução de código externo ou auto-merge.
3. Ler changelog/skills da versão alvo e revisar impacto. Atualizar em branch, testar tipos, core, schemas, build, instalação limpa e auditoria; smoke em navegador e Windows se launcher mudar.
4. Aprovar PR de runtime; `npm ci` sincroniza exatamente as skills daquela versão. Registrar versão em VALIDATION.md. Não instalar toda novidade como módulo só porque existe.
5. O snapshot no Git serve de fallback offline; o cache local e o artifact semanal mostram as referências atuais. A IA consulta sempre o índice atualizado antes de desenvolver capacidades incomuns, com busca e filtro de versão.

Steam exige distribuição desktop separada; não incluir servidor dev. Unity continua prova de portabilidade, Switch exige estudo específico.

A lista curada nunca restringe o universo de busca. A partir da v0.6, a busca normaliza espaços/hífens/acentos, retorna totais, paginação (--offset/--limit), --all e URL-base do commit oficial dos exemplos, de modo que qualquer gênero ou mecânica possa ser consultada. A IA deve pesquisar o índice completo antes de uma nova capacidade, não só a lista de prioridades.
