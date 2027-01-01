# Áudio, iluminação, shaders e efeitos — FreeDOM v0.8

A seção original v0.7 abaixo descreve o primeiro laboratório. Consulte v0.8 ao fim para as capacidades que evoluíram.

## Tela "Efeitos" do Studio (Estado: TESTAR)

- Abas **Tela** e **Ação**; lista de efeitos fixos da engine e do projeto; prévia no mapa real; passos na ordem; o painel direito mostra só os campos do passo escolhido.
- Efeito fixo não muda: **Duplicar para editar** cria a cópia no projeto. `fx-alvo` = "Quem usar o efeito".
- **Usar este efeito:** ligar ao entrar no cenário (tela), passo `effect.run` num evento, ou numa ação do jogo (`interaction.effectId` em `rules.json`, roda em quem concluiu a ação; a simulação emite `action.effect`).
- **Pedir para a IA** copia o pedido; a IA grava a receita com id `efeito-...`.
- Som, material com normal map, importar/exportar JSON e métricas ficam em **Avançado**.
- No TESTAR do Studio, efeitos continuam aparecendo só como registro; o visual roda na prévia da tela Efeitos e no jogo.

## Fluxo para o criador
Abra FreeDOM com start.bat ou npm run dev; clique em **Estúdio de efeitos** ou acesse /effects.html. Escolha um preset, carregue e execute. Teste ações individuais antes de adicionar à sequência. Edite parâmetros, reordene, remova e exporte o JSON. A importação no Studio aceita a biblioteca de uma receita (array); ela substitui a biblioteca editável, portanto exporte a anterior e peça à IA para mesclar por ID sem duplicar. Para partículas em entidade, troque o alvo de teste `preview` pelo ID real antes de usar no projeto. A prévia usa geometria original de teste e um alvo fixo, não a cena corrente do Studio.

## CLI para as IAs

- npm run effects -- catalogue: schemas, limites e presets.
- npm run effects -- preset fx-night: biblioteca JSON pronta para importar.
- npm run effects -- manifest caminho.json: valida o manifesto de áudio.

## Contrato único
`packages/core/effects.ts` contém schemas, limites, presets, mixer e manifesto de cues. `events.ts` registra cada ação, expõe JSON Schema em npm run catalogue, valida e delega para EventPort.applyEffect. O adaptador `packages/runtime-phaser/effects.ts` usa o próprio `Visuals` para ações antigas. O Studio narrativo tem formulários para ações novas e prévia de log; o estúdio de efeitos usa a execução gráfica real. Presets são receitas comuns que podem ser referenciadas por event.call ou parametrizadas por templates.

| Ação | Uso |
|---|---|
| audio.play | cueId pre-carregado, soundId identifica instância/slot, bus music/ambience/sfx/voice, volume 0–1, loop |
| audio.stop | parar/destruir slot por soundId |
| audio.mix | volume master ou categoria; volume final = master × categoria × volume do slot |
| lighting.ambient | cor ambiente RGB em objetos ilumináveis |
| lighting.point | criar/atualizar mesma luz por lightId, x/y em pixels, raio, cor, intensidade |
| lighting.remove | remover luz por ID |
| weather.set | none, rain, snow, dust; intensidade 0–1 |
| weather.lightning | relâmpagos com trovão em intervalo sorteado entre minSeconds e maxSeconds (o primeiro após 1,2 s); para com fx.clear ou weather none; faz parte do efeito fixo Tempestade (TESTAR) |
| filter.set | none, vignette, grayscale, sepia, pixelate, blur; força 0–1 |
| camera.shake / camera.flash / transition.fade | transições e impacto existentes |
| particles.burst | explosão de partículas no alvo, pool compartilhado |
| fx.clear | remover recursos gerenciados, restaurar ambiente branco, mix inicial e transientes |

Todos os campos são dados; não há eval ou script por cena. O Phaser usa shaders nativos WebGL para filtros e iluminação; Canvas suporta as demais ações e sinaliza quando WebGL é obrigatório. A intensidade de filtros não representa unidades físicas; use a prévia. A iluminação é opcional por objeto (Effects.lightable registra, ativação só ao usar luz; ou setLighting), não aplicada automaticamente a toda cena futura. Modificar uma luz existente não cria outra. Uma cena independente instanciará Effects uma vez, não uma vez por receita.

## Áudio
Use assets próprios/autorizados. Nenhuma música ou efeito sonoro é fornecido por esta release. Para experimentar, escolha um arquivo local e ID na interface e use audio.play com esse cueId. A importação decodifica em memória (Web Audio); limite de 12 arquivos, 12 MiB por arquivo, duração por arquivo de 3 minutos e 18 milhões de amostras decodificadas no total. O JSON exportado não contém áudio nem caminhos ao disco. Para jogo real, manifeste os arquivos em seu projeto:

```json
{"schemaVersion":1,"cues":[{"id":"rain","sources":["assets/audio/rain.ogg","assets/audio/rain.mp3"]}]}
```

O exemplo é ilustrativo, não há arquivos embutidos. Coloque os arquivos correspondentes em assets/ e chame preloadCues(scene, manifest) no preload da cena. O schema rejeita URLs externas, extensão não suportada, traversal e IDs duplicados. O runtime verifica a cache antes de tocar; o navegador pode exigir interação. A IA deve configurar o preload uma vez e reutilizar IDs nas receitas. Os sons são gerenciados por cena; volumes iniciais master=1, music/ambience=.7, sfx/voice=1. Sons não loop são liberados ao completar; slot repetido substitui o anterior. Para música entre cenas, crossfade e áudio espacial, ampliar este módulo em vez de copiar código.

## Recursos e limites
8 luzes gerenciadas (limite real do renderer pode ser menor), 24 slots simultâneos, 180 partículas de clima, 150 partículas de burst, 1 filtro de câmera gerenciado. Contadores/FPS na prévia, não medição precisa de VRAM ou benchmark de jogo. Cada nova configuração de clima remove o emissor anterior; filtro substitui o anterior; a cena libera seus recursos ao encerrar. As texturas procedurais pequenas têm chaves estáveis. Não remover filtros/som de outros sistemas. Os estados persistentes de apresentação não são revertidos no cancelamento; ações de limpeza explícitas e transientes canceláveis. Não armazenar objetos Phaser no save.

## Gates registrados na v0.7 (revistos na seção v0.8)
- Integrar manifest de áudio e presets ao workspace e à prévia da cena real, catálogo navegável de assets e armazenamento no projeto.
- Mixer persistente entre cenas, crossfade, automação/fades por grupo, espacialização, preloading/streaming e testes dispositivos/mute/acessibilidade.
- Luz seguindo entidade, ciclo dia/noite, flicker, normal maps e oclusão geométrica por obstáculos (não confundir com iluminação nativa).
- Shaders de água, vento, fog, dissolve, glow/bloom, distorção e material por sprite; biblioteca GLSL curada com parâmetros e limites, não código arbitrário em eventos.
- Transições entre cenas, mais presets de clima, profiling com Spector e mapas reais, qualidade adaptativa.
- Testar Windows, WebGL/Canvas e hardware real; compatibilidade futura Unity pelo mesmo contrato de dados.

## v0.8 — recursos avançados

A partir de v0.8, a aba **Efeitos no cenário** abre o mesmo laboratório dentro do Studio, mostrando a grade autoral, objetos e personagens por IDs reais. A prévia usa tilesets carregados na camada base e geometria provisória para personagens/objetos; a prévia desenha base, detalhes, camada superior e carimbos com os tilesets do projeto. Use setas/WASD, clique para escolher coordenadas, selecione a entidade em lighting.follow e use Mover alvo para testar. Salvar receita mescla por ID (confirma substituição), usa o histórico/undo e valida o workspace. Marcar **Efeitos iniciais do cenário** salva `scene.startEffectsId` (campo opcional v1); reabrir a aba recupera a receita. `playSceneEffects` é o helper de runtime para o carregador do jogo executar após preload/interação; o player de workspaces executa startEffectsId pelo EventRunner após criar atores e luzes. O editor multi-mapas permite selecionar a receita de cada mapa; vínculo de sprites e biblioteca de arquivos descritos em **Pendências fechadas na v0.8**.

### Relógio, luz e oclusores
- `daynight.set`: enabled, startHour (0–24), dayLengthMs (1s–24h reais por dia). Interpolação RGB de uma paleta manhã/dia/tarde/noite; relógio de apresentação compartilhado por Phaser.Game, mantém a hora entre cenas, não conta tempo de jogo offline. lighting.ambient desliga o ciclo; fx.clear reinicia. Com `sync:true`, a hora passa a ser da simulação (`Game.clock`): avança por tick (300 ms), para quando o jogo pausa e é salva e carregada com a partida; receitas iniciais de outros mapas não reiniciam o relógio. A prévia do Studio mostra apenas a hora inicial de um relógio sincronizado.
- `lighting.follow`: ID da luz, entityId, offsets em pixels, raio, cor, intensidade. O adaptador resolve a posição real por quadro; ausência temporária esconde a luz, lighting.point com mesmo ID desanexa.
- `lighting.shadows`: ligar/desligar e opacity (0–1). O editor tem ferramentas Oclusor/Remover oclusor, camada independente de colisão (roxo). Mapas sem camada explícita inferem árvores; a primeira edição materializa essa camada. `packages/core/shadow-map.ts` calcula por canal (ambiente + luz visível) / (ambiente + toda a luz), com 5 amostras por luz para a penumbra, e o resultado multiplica a cena (até 20 Hz): o lugar bloqueado para uma lâmpada continua iluminado pelas outras. Oclusores em grade via DDA; é uma aproximação 2D, sem alturas, transparência ou geometria arbitrária.
- `normal-map`: no editor de sprites, gere PNG RGB do atlas por luminância, Sobel OpenCV, força, suavização e inversão. O atlas original não é modificado; formato/dimensões idênticos. Altura inferred de cor não é reconstrução física; revise o relevo e bordas, especialmente entre frames encostados. CLI: `python tools/sprites/normal_map.py sheet.png sheet-normal.png --strength 2 --soften .5` (saída não sobrescreve). Na aba de efeitos, carregue par difusa/normal para luz dinâmica. Para jogo real, `preloadNormalTextures` recebe manifesto {schemaVersion:1,textures:[{id:"rock",diffuse:"assets/rock.png",normal:"assets/rock-normal.png"}]} via loader nativo; CLI `npm run effects -- normal-manifest arquivo.json` valida caminhos e IDs. Para personagens, use o botão **Normal map** no modelo (Personagens e objetos > Modelos de personagem): o player aplica o mapa a todas as animações.

### Biblioteca de shaders
14 efeitos além de none: vignette, grayscale, sepia, pixelate, blur, bloom, barrel, bokeh, water, heat, wind, fog, crt, dissolve. Os seis últimos são GLSL originais, de câmera e um passe, com força numérica e tempo. São distorções/coloração de tela inteira; não são água/vento por material de sprite. Bloom usa composição nativa com passes internos. Um filtro gerenciado por câmera, com máscara opcional (`mask`: retângulo ou elipse em pixels, `invert` aplica fora). `material.set` aplica um shader a um objeto ou personagem (`targetId`, `material`, `strength`, máscara full/top/bottom/left/right). Combinar passes arbitrários, qualidade adaptativa e designer de GLSL continuam futuros. Não aceitar código GLSL arbitrário vindo de JSON.

### Transições e áudio
- `scene.transition(sceneId,durationMs,style)`: fade ou crossfade usando ScenePlugin.transition com destino registrado no Game. Ações antes da transição podem ser diálogo etc., mas ela é obrigatoriamente o último passo direto de uma receita (não subevento). Depois de iniciada a transição, o cancelamento é cooperativo e aguarda o commit nativo; não restaura a cena anterior. Laboratório tem duas cenas Phaser de teste (preview-a e preview-b, mesma grade com identificação da segunda); O player de múltiplos mapas alterna duas cenas (play-a/play-b): links e `scene.transition` com crossfade mostram os dois mapas ao mesmo tempo; fade continua disponível. Cenas com preload lento, falha de asset e transições interrompidas por encerramento do game merecem testes específicos.
- `audio.crossfade`: cueId, soundId, bus music/ambience, volume, durationMs; fade de potência constante (sin/cos) por frame do Game. Música/ambiente em loop persistem entre cenas e usam o mesmo mixer; demais sons pertencem à cena. Mudar um bus altera os dois sons durante crossfade. Cancelamento antes de concluir descarta novo som e restaura o anterior. fx.clear limpa também mix/slots persistentes do game. A importação de arquivos continua em memória; projeto ainda precisa armazenar assets/manifests e configurar preload. Não há música fornecida.
- O menu **Som** do player grava os volumes do jogador no navegador (`freedom:audio:v1`); eles se aplicam por cima do mix das receitas.

### Biblioteca de assets do projeto
Áudios e materiais (difusa + normal) ficam em `library/<id-do-projeto>/`, fora do Git. O laboratório grava e recarrega; o player pré-carrega os áudios. Funciona apenas com o servidor local (`dev`/`preview`), aceita até 12 MiB por arquivo, pede confirmação para substituir e não apaga (remova o arquivo na pasta). Um jogo exportado ainda precisa do próprio manifesto.

### Desempenho
Preview usa pool de tiles na viewport (sem uma imagem/canvas gigante para o mapa) e limite de 2.000 entidades e 2.000 objetos provisórios. Editor Canvas2D limita dimensões a 2048 px para não esgotar memória; edição fina de mapas gigantes com zoom/chunks ainda necessária. Testes e comandos em PERFORMANCE.md.

## Efeitos de ação fixos (TESTAR)

33 efeitos prontos em `core/builtin-effects.ts`, agrupados em Trabalho, Conquistas, Emoções e Estados. Rodam em quem usar o efeito (`fx-alvo`), por `effect.run` ou por uma ação de objeto. Não têm som próprio.


## Laboratório visual (Fase H do plano visual, 31/12/2026)

Fica na aba **Efeitos → Visual** do Studio — o mesmo Estúdio de efeitos, nenhuma tela nova. Usa a
prévia do mapa real que já existe e o mesmo histórico/desfazer/autosave do Studio.

- **Perfil visual do projeto** (`project.settings.visual`, opt-in, validado em
  `packages/core/visual-lab.ts`): `presets` nomeados (`/^[a-z][a-z0-9_-]{0,39}$/`) e `active`.
  Campos, todos opcionais e limitados: `hour` (0–24), `weather` (clear/cloudy/rain/storm), `moon`
  (none/full), `quality` (leve/media/alta), `ambient` (0–150%, 100 = luz do horário), `shadows`
  (0–100), `rim` (0–200), `bloom` (0–100), `particles` (0–100), `water` (0–100), `wet` (0–100),
  `normals` (booleano) e `wind` (`strength`/`gusts` 0–200, `direction` 0–359). Sem
  `settings.visual` nada muda; o padrão (100 em tudo que é do jogo, `wet` 0) não altera o jogo.
- **A prévia não tem desenho próprio:** `visualPreviewSteps` monta uma receita curta com passos
  que o Estúdio já valida — `daynight.set` (hora), `lighting.ambient` (luz do horário escalada
  pelo "luz ambiente"), `lighting.shadows`, `weather.set` + `weather.lightning` na tempestade,
  `filter.set` de bloom ou água — e o preview repinta o fundo real com a umidade do chão
  (`setWet` → `setGroundLook` + `drawScene`). Qualidade `leve` desliga brilho, sombras e água,
  como no jogo.
- **Antes/depois, reset, arquivo e perfis:** "Ver original (antes)" limpa a prévia e devolve o
  mapa sem perfil; "Aplicar no preview" refaz; "Resetar" volta ao padrão; "Exportar/Importar
  (JSON)" usa `visualExportJson`/`visualImport` (`{schemaVersion:1,name,profile}`); "Salvar como
  perfil do projeto" grava em `settings.visual.presets` pelo `commit` do Studio (entra no
  desfazer/autosave); "Usar no jogo" liga/desliga o `active`.
- **Avisos** (`visualWarnings`): sem WebGL, luz ambiente/brilho/sombras/água não aparecem na
  prévia; a prévia mostra um filtro por vez (fica o brilho; a água só no jogo); qualidade leve;
  brilho de borda só no jogo; vento fica guardado no perfil; lua cheia é do calendário; nublado
  não muda o céu da prévia; partículas só aparecem na chuva; normal maps pedem um material da
  biblioteca; umidade pede o chão vivo (`settings.ground`).
- **O que o jogo aplica do perfil ativo** (`activeVisual` em `studio/sim-view.ts`):
  `visualLook` multiplica o brilho difuso e o brilho de borda do horário; `visualShadow` regula a
  sombra do sol (força e alcance); `visualWet` garante a umidade mínima do chão (com o chão
  vivo). Hora, céu, lua, partículas e vento do perfil são da prévia e de referência: o jogo segue
  o relógio, o clima e o campo de vento.
- **Custo:** os contadores da prévia continuam na linha de métricas do próprio Estúdio (FPS,
  luzes, partículas, filtros, tiles em pool, hora, oclusores); não são medida de gameplay.
- **Fora do laboratório** (decisão do plano): janelas vivas, luz de portas, mar bioluminescente,
  manhã de névoa dourada, noite massiva de vagalumes e dia das pétalas.
- **Verificação:** `tests/visual-lab.test.ts` (validação, padrão neutro, receita aceita por
  `validateRecipe`, avisos, exportar/importar, aplicação no jogo e ligação Studio/jogo); teste no
  Studio com Chromium em janela e GPU real (projeto de exemplo): aba Visual abre com 11
  controles e 4 seletores, a prévia aplica o perfil (57–60 FPS · 1 filtro · 108/108 tiles), céu de
  tempestade mostra 48–52/180 partículas, "Salvar como perfil do projeto" cria o perfil na lista
  com carregar/usar/excluir, nenhum erro de página. Também entrou o CSS que faltava dos quadros
  do Estúdio de efeitos (Tela/Ação/Visual) em `studio.css`.

## Fase Final do plano visual — setas do vento e orçamento de partículas (31/12/2026)

- **Setas do vento na prévia** (o "vetor de vento no laboratório" que a Fase A deixou para o fim):
  em Visual → **Avançado → "Setas do vento na prévia"** (Sim/Não) aparece uma grade 9×6 de setas
  por cima do mapa real, com a direção (0° leste, 90° sul), a força (tamanho) e as manchas de
  rajada do perfil (`visualWindAt`/`visualWindVectors` em `core/visual-lab.ts`). É só da visão do
  laboratório: não vai para o perfil nem para o save, o "Ver original (antes)" esconde as setas,
  "Parar" e a troca de aba limpam, e "Voltar ao perfil (depois)" desenha de novo. O aviso de vento
  agora diz isso em vez de "a prévia não mostra" (`docs/WIND.md`). Verificado no Studio com
  Chromium em janela e GPU real (projeto de exemplo, 640×448): setas desenhadas, direção 20° muda
  o desenho, antes/depois alternam, sem erro de página; testes em `tests/visual-lab.test.ts`.
- **Orçamento de partículas** (`packages/core/particle-budget.ts`, `tests/particle-budget.test.ts`):
  teto global de 40 000 partículas decorativas e teto por camada — prado 16 000 folhas, pólen e
  vagalumes 12 000, chuva 900 gotas vivas, faíscas de estrela 260, chuva de reserva 460/260,
  receita `weather.set` 180 (igual a `effectLimits`). `SkyScene` (emissor de chuva, faíscas,
  pólen/vagalumes, prado) e `studio/weather-fx.ts` leem o orçamento; `rainBurstCount` limita a
  quantidade por rajada pela duração da queda e reduz 70% com clima reduzido. Nada muda de regra,
  save ou simulação.
- **Medição e limites:** a bateria comparável e o achado da tela a 200% estão em
  `docs/PERFORMANCE.md` ("Fase Final do plano visual").
