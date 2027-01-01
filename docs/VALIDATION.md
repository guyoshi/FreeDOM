# Validação da fundação v0.1.0

- npm install: concluído; package-lock.json incluído.
- npm run build: TypeScript + Vite concluídos. Vite advertiu sobre bundle Phaser de ~1,49 MB minificado (344 kB gzip); otimização futura.
- npm test: 10 testes passaram (estado isolado, movimentação, colisões, save, atomicidade de comandos, IDs, seed, vetor de portabilidade, ordem de eventos e falhas).
- npm run validate: projeto island-demo validado.
- npm run catalogue: catálogo JSON retornado.
- Servidor Vite: iniciou em localhost:5173.
- Smoke visual: não concluído; Chromium instalado como wrapper sem binário executável. Não marcar o adaptador/execução gráfica como testado. Primeiro teste manual: selecionar personagem, mover, salvar/carregar, executar diálogo e zoom/retorno.

O primeiro núcleo está testado em Node 24, mas o Windows do usuário, port Unity e o editor completo não foram testados/implementados.

## v0.2.0 — 27/12/2026
- Zod 4.1.13, Rex Phaser 3 v1.80.20, Spector.js 0.9.33 (dev) instalados. Pillow 11.3.0, OpenCV headless 4.12.0.88 e NumPy 2.2.6 instalados em ambiente Python separado para os testes.
- Build TypeScript/Vite aprovado (warning de bundle > 500 kB, total ~1,55 MB minificado).
- 14 testes Node aprovados; 3 testes Python aprovados com imagens sintéticas. Projeto e receita visual validaram. Não foram consumidos créditos de geração de imagens.
- Catálogo tem nove ações e schemas derivadas do Zod. A execução visual não foi confirmada em navegador funcional; Light2D/Glow/Rex, presets, sombras e Studio completo ainda precisam de integração/testes específicos conforme LIBRARIES.md.
- Nenhum acesso direto ao disco Windows. Pacote preparado para atualização conservadora da versão anterior.

## v0.3.0 — 27/12/2026

- Phaser 4.3.0, Vite 6.4.6 e Zod 4.6.7; Rex v3 removido (não utilizado). npm audit: zero vulnerabilidades na data da verificação.
- Build TypeScript/Vite aprovado. Bundle minificado ~2,05 MB (472 kB gzip); avisos de tamanho e comentários de pureza do Zod, sem falha de build.
- 14 testes Node aprovados; projeto e receita visual válidos.
- Smoke real Chromium headless com renderização WebGL por software: porta 5173 ocupada deliberadamente, Vite iniciou em 5174; cena carregou, movimento avançou o turno, save/load, dois diálogos com foco de câmera e sequência visual de fade, partículas, shake e flash concluídos sem erro JS.
- Lighting e glow adaptados à API v4 mas não exercitados pela demo; verificação visual de qualidade, execução em Windows, Steam/Unity e World3D continuam pendentes.
- Dependabot semanal e workflow de validação preparados. A instalação fixa usa package-lock.json.
- 3 testes do pipeline Python de sprites aprovados usando as dependências fixadas.

## v0.4.0 — 27/12/2026

- 13 ações de evento registradas, com schemas Zod. Escolhas/estado/condições e chamadas por ID; pré-validação de todo o grafo, limite de profundidade/expansão, ciclos recusados, IDs únicos, ausência de efeitos antes da validação. Estado confirma ao sucesso, apresentação ainda sem rollback.
- 19 testes Node, 4 testes Python aprovados. Build TypeScript/Vite, projeto e receita de escolhas com biblioteca validados; npm audit: zero vulnerabilidades na data da consulta. Bundle ~2,06 MB minificado, avisos de tamanho/pureza Zod permanecem.
- Smoke Chromium headless WebGL por software: catálogo de 20 módulos, ambos os ramos de escolha, save/reset/load, dois diálogos do evento antigo e sequência de FX concluídos sem erro JS.
- Walk review executado com três frames sintéticos, detectou duplicata, gerou GIF e JSON. Não é teste de reconhecimento anatômico de pernas. Ainda não testado em spritesheets reais do autor.
- Catálogo de módulos em JSON + visual, sem instalação/ativação pelo editor. 3D somente planejado; não implementado. Skills locais de módulos e sprites adicionadas; as 33 upstream continuam na dependência fixada.
- Windows local, editor completo, gatilhos/cancelamento, câmera follow, iluminação/glow exercitados em cena, Steam/Unity não validados nesta release. A execução do CI depende do GitHub.

## v0.5.0 — 27/12/2026

- Phaser atual confirmado 4.3.0; 33 skills com metadados compatíveis sincronizadas para Codex e Claude a partir do pacote instalado. Snapshot de referência real: 325 links de tutoriais/categorias e 3372 caminhos de código no índice oficial; refresh online e busca offline testados. Workflow semanal com artifact e issue configurado, execução remota ainda não confirmada.
- 15 ações registradas; TriggerDispatcher com interação/região/sinal/tick exato, prioridade, once, snapshot; demo de interação. Cancelamento cooperativo, lock até finish, restauração de câmera e efeitos transitórios em cancelamento, follow/bounds e reset. Não há integração automática com scheduler/regiões; params/escopo, condições compostas, presets e rollback externo pendentes.
- 23 testes Node aprovados, build e validações de projeto/receita aprovadas; npm audit: zero vulnerabilidades. Avisos de bundle ~2,07 MB minificado e comentários Zod permanecem.
- Smoke Chromium headless WebGL por software aprovado: interação por gatilho, cancelamento de modal, desbloqueio do movimento, diálogo com escolha concluído, camera follow/reset, cancelamento de FX e diálogo antigo. Windows local e CI remoto ainda pendentes; não implementar etapas 5–8 neste incremento.

## Studio e simulação (etapas 5–8, primeira fatia) — 27/12/2026

- 28 testes Node aprovados (9 novos em tests/authoring.test.ts); tsc e build Vite aprovados, incluindo studio.html.
- Smoke Chromium headless em Linux: pintar, desfazer/refazer, objeto, região, ordem de colheita, save/load, evento disparado por região, prévia com escolha, exclusão bloqueada por referência, exportação, persistência após recarga, largura de 420 px e demo original, sem erros JS.
- TESTAR: Windows do autor, uso real pelo autor, toque em celular, mapas grandes (pathfinding por turno não foi medido). Os testes Python de sprites não foram reexecutados (sem alteração).

## Integração Studio e gatilhos — 27/12/2026

- Prévia do Studio cobre todas as ações do catálogo (teste automático); regiões usam o TriggerDispatcher no Studio e na demo.
- 34 testes Node, build e smoke Chromium headless em Linux aprovados. TESTAR no Windows. A demo lê os arquivos de examples/, não o documento salvo no navegador pelo Studio.

## v0.6.0 — 27/12/2026

- 40 testes Node e 5 testes Python aprovados; TypeScript/Vite, validação do projeto, compilação de receitas e autoria via CLI aprovados. npm audit: zero vulnerabilidades. Avisos de tamanho do bundle (~1,96 MB minificado) e comentários Zod permanecem.
- Smoke Chromium headless Linux: importar spritesheet sintético, remover fundo, selecionar e ordenar frames, salvar e pré-visualizar animação, diagnóstico de caminhada, exportar PNG/JSON, reabrir; criar e exportar workspace, selecionar módulo opcional como solicitado. Importar/exportar workspace no Studio preservou a seleção de módulos; formulário de condições compostas exibido. 
- O diagnóstico de caminhada não reconhece anatomia nem corrige pernas automaticamente. Testar com assets reais do autor e Windows; integração visual de atlas com entidades segue pendente.
- Templates são compilados antes de executar, escopos são chaves persistentes por instância, idioma é escolhido na compilação; não há localização dinâmica da UI. A seleção de módulos distingue ativos/recomendados de solicitações, não altera ainda o bundle/runtime. O editor de sprites usa o pipeline Python local via Vite; build estático não executa Python.
- A outra IA pode continuar usando os contratos de AUTHORING.md, EVENTS.md, SPRITE_STUDIO.md e PHASER.md. Etapas 2–4 têm base funcional; os gates restantes estão em ROADMAP.md. CI remoto e Windows não verificados nesta entrega.

## v0.7.0 — 27/12/2026

- 44 testes Node aprovados (4 novos de presets, contratos, mix, manifesto e capacidades), TypeScript/Vite, npm run validate e CLI de presets aprovados. npm audit zero vulnerabilidades. Bundle compartilhado Phaser ~1,96 MB minificado, aviso de tamanho e comentários Zod permanecem.
- Smoke Chromium headless Linux/WebGL software, inclusive build estático: presets dia/noite (capturas distintas e 1 luz ativa), chuva (partículas ativas), neve, sépia; export/reimport de receita; arquivo WAV silencioso sintético local carregado, loop alocado, mix, clear e recursos liberados. Demo original executou visual-event com sucesso; nenhum erro JS no smoke. Não foi um teste auditivo de música nem de qualidade artística. Sem assets de áudio incorporados.
- A iluminação nos objetos registrados só é ativada ao usar ambiente/luz; fx.clear volta ao estado não iluminado. Filtros e luzes são WebGL-only, a prévia informa erro quando indisponível. FPS/contadores no laboratório não são benchmark de desempenho.
- Windows, dispositivos móveis, Canvas fallback, muitos assets reais, oclusão, normal maps, shaders GLSL personalizados, crossfade/áudio entre cenas e prévia gráfica no mapa real ainda não validados/implementados. Ver EFFECTS.md. Não rodamos testes Python nesta release (sem mudanças no pipeline).

## Interface do Studio, tilesets e etapas 5–8 — 27/12/2026

- 48 testes Node aprovados (8 novos em tests/game.test.ts); tsc e build Vite aprovados.
- Smoke Chromium headless em Linux, sem erros JS: novo jogo por modelo, importar PNG como tileset, presets de colisão, carimbo, colisão no mapa, iluminação, todas as abas, andar e interagir no teste e no Phaser (/game.html), passagem para outro mapa no Phaser.
- TESTAR: Windows do autor, uso real, toque, tilesets reais, mapas grandes (colisão e pathfinding não medidos), autotile pela interface, save/load pela interface, efeitos de câmera em game.html. Testes Python não reexecutados (sem alteração).

### Junção com o estúdio de efeitos

- 52/52 testes, tsc e vite build ok; páginas abrem sem erros no Chromium headless (Linux).
- Chuva, filtro e luz pontual disparados por região em game.html. Corrigido em effects.ts: `lighting.point` como primeiro efeito de luz falhava com "Limite de luzes atingido".
- TESTAR no Windows. Áudio não é carregado em game.html.

## Gerenciador de controles

- 55/55 testes, tsc e vite build ok.
- Chromium headless: captura de tecla e de botão de controle, teclado, analógico (gamepad simulado), clique para andar, menu e layout de toque.
- TESTAR: Windows, controle físico, tela touch real, mouse com eventos.

## UI do jogo

- 57/57 testes, tsc e vite build ok.
- Chromium headless: editor Telas, troca de tema, HUD, pausa, inventário navegado por teclado e largura de celular.
- TESTAR: Windows, controle físico, celular real, animações a olho.

## v0.8 — efeitos avançados + integração com a evolução paralela do Studio
- Antes da fusão: 49 testes Node, 7 testes Python, build/validate e npm audit (0 vulnerabilidades); smoke visual WebGL Linux passou. Após a fusão: 62 testes Node passaram. Ver PERFORMANCE.md para resultado inicial de mapas grandes e limites.
- Workflow benchmark.yml: matriz Windows/Linux e artifact JSON; execução local Windows físico e GPU não comprovadas.
- Player multi-mapas integrado ao relógio/luzes/oclusores/receita inicial e fade por mapa; crossfade visual simultâneo entre mapas, culling do player completo e manifests persistentes ainda pendentes.
- Após fusão: smoke Chromium WebGL passou novamente (incluindo gravação de receita pelo Studio multi-mapas); build e validate também passaram. Player de jogo completo requer smoke adicional; não confundir com o laboratório.

## Modelos de personagem — 27/12/2026

- `npm test` 67/67 (inclui cortes de folha, espelhamento, importação do Estúdio, comandos atômicos e velocidade na simulação); `tsc --noEmit` e `vite build` sem erros.
- Chromium headless (Linux): criar modelo, boneco provisório, aplicar a personagens, ver no editor e andar no Phaser, sem erros de console.
- TESTAR: Windows, spritesheets reais (RPG Maker/LPC), importação do Estúdio pela interface, suavidade da animação a olho.

## Diálogos, popups e alertas (27/12/2026)
CRIADO. Testes unitários, tsc, vite build e Chromium headless (balão no teste do Studio, escolha, confirmação, alerta). TESTAR: balão no runtime Phaser com zoom/câmera em movimento, toque e gamepad reais, celular.

## Marca oficial, abertura animada e favicon — 27/12/2026
CRIADO. Monograma FD oficializado pelo criador (docs/BRAND.md): símbolo, logo escuro/claro, SVG animado, favicon SVG/PNG e ícones 180/512 em public/. As seis entradas HTML incluem favicon, overlay de abertura/carregamento compartilhado (packages/brand/brand.css + boot.ts) e marca no cabeçalho. Teste de presença/referências adicionado em tests/brand.test.ts. Verificação estática dos arquivos e referências feita; TESTAR no Windows: recarregar Studio/jogo, conferir animação, saída do overlay e favicon na aba, e rodar npm test/build.

## Plataformas: versão mobile opcional — 27/12/2026
CRIADO. `project.platforms.mobile` (aditivo, schemaVersion 1; ausente = só PC) com autoridade única `mobileEnabled` em core/model.ts. Configuração em Sistemas → Plataformas, interruptor na aba Telas, escolha ao criar jogo novo (Studio e projects.html) e comando de autoria `project.platforms`. Sem mobile: prévia Celular não aparece, comandos de toque ficam ocultos nos Controles e o analógico/botões de toque não são criados em game.html. Exemplo da ilha/jogo do criador com mobile desligado. Teste em tests/platforms.test.ts. Verificação estática das referências feita; TESTAR no Windows: recarregar a aba Telas (só PC), ligar/desligar em Sistemas e rodar npm test/build.

## Design A+C, menu expansível e autosave reforçado — 27/12/2026
CRIADO. Escolha do criador: visual A (foco no mapa) com recursos do C (inspetor contextual, barra de status, propriedades compactas). Menu superior em uma barra: aba aberta mostra ícone+nome, demais só ícone com tooltip, expansão animada leve (respeita prefers-reduced-motion). Mapa centralizado com zoom inicial ajustado ao tamanho, ferramentas agrupadas com separadores e % de zoom, pincel com nomes (Grama/Areia/Água/Caminho/Floresta/Pedra). Autosave: documento inteiro gravado a cada edição confirmada no localStorage, indicador ✓ Salvo com hora/erro no topo, backup da última versão boa, preservação de autosave corrompido com recuperação do backup e snapshot antes de importar/criar novo/restaurar. Teste em tests/autosave.test.ts. Limite conhecido registrado em docs/STUDIO.md: projeto do navegador e arquivo da IA/CLI são fontes separadas até existir abertura/gravação direta em arquivo. TESTAR no Windows: trocar de aba vendo a animação, editar e conferir o horário do autosave, recarregar e rodar npm test/build.

## Abrir e salvar direto no arquivo do projeto — 27/12/2026
CRIADO. File System Access (Chrome/Edge) em packages/studio/project-file.ts: abrir `.freedom.json`, salvar como, autosave debounced direto no arquivo a cada edição confirmada, handle persistido em IndexedDB com reconexão/permissão ao reabrir, detecção de edição externa com recarregamento e proteção contra sobrescrever conflito. Indicador no topo mostra arquivo e hora. Página Projetos com os mesmos botões. Autosave do navegador segue como cache/backup; importar/exportar segue como fallback. Teste em tests/project-file.test.ts. TESTAR no Windows/Chrome: salvar como numa pasta do jogo, editar, conferir o arquivo mudar, fechar/reabrir o Studio, editar o arquivo por fora e rodar npm test/build.

## Tileset de teste e pasta Projects — 27/12/2026
CRIADO. Tileset pixel-art de ilha com 32 tiles 48×48 (grama, areia, água, caminho, floresta, pedra, ponte, casa etc.), aplicado ao mapa atual da ilha e embutido no projeto. Projeto salvo em `Projects/island-demo/island-demo.freedom.json`, com PNG/manifesto/prévia em `Projects/island-demo/assets/`; `/Projects/` entrou no .gitignore e a convenção foi registrada em AGENTS.md/docs/STUDIO.md. Seletor de arquivo com id próprio para lembrar a pasta. TESTAR: abrir esse arquivo no Studio, pintar com o tileset, editar e conferir o autosave no arquivo.

## Tileset base, vários tilesets, régua/zoom e configurações — 27/12/2026
CRIADO. Base do FreeDOM embutida em todo projeto novo/importado/antigo (migração de grass/sand/water/path/tree/stone para ts-base-*), importação de vários PNG de uma vez, seletor de tileset ativo na paleta de pintura, régua numerada liga/desliga, zoom −/%/+ visível e Sistemas → Projeto com nome, cena inicial, idioma, resolução, pixel art e publicação recolhida. API de autoria ganhou project.settings/project.metadata/project.startScene. Teste em tests/base-tileset.test.ts. TESTAR no Windows: recarregar, pintar trocando de tileset, desligar a régua, mudar cena inicial e rodar npm test/build.

## Movimento livre, comportamentos de NPC e pausa (27/12/2026)
CRIADO. `npm test` 77/77, `tsc` e `vite build` sem erros; Chromium headless: diagonal e Esc no game.html e no Testar jogo, NPC andando, pergunta com escolha e balão no runtime Phaser. TESTAR: sensação do movimento, toque e gamepad reais, patrulhas em mapas com paredes, Windows.

## Gatilhos/páginas, movimento em eventos e efeitos sob medida (27/12/2026)
CRIADO. `npm test` 83/83, `tsc` e `vite build` sem erros; Chromium headless (game.html e Testar jogo): página automática uma vez, pulo e rota do NPC, patrulha em paralelo, cutscene, fade com metade em preto e branco, editor de páginas e de eventos. TESTAR: toque/proximidade jogando à mão, troca de mapa por evento, save/load com memória própria, Windows.

## v0.8 — pendências de efeitos, player e biblioteca — 27/12/2026
CLAUDE. TESTADO em Linux, WebGL por software (llvmpipe): 72 testes Node, 7 Python, `tsc`, `vite build` e validate do exemplo; `tools/player-smoke.py` (modelo de personagem com normal map, relógio sincronizado com save/load, sombras, material, máscara, crossfade entre mapas, volume após recarregar, biblioteca de áudio, camadas/carimbos na prévia) e `tools/benchmark-browser.py`, sem erros JS/GLSL.
TESTAR: Windows e GPU real (`benchmark.bat` agora roda também o smoke do player com `--gpu`); qualidade visual de sombras, materiais e normal maps com arte autoral; som audível; envio do normal map pelo botão do modelo (o smoke injeta o projeto pronto), iluminação do normal map em quadros espelhados e gravação de material pelo laboratório.

## 1080p e tela de carregamento — 27/12/2026
CLAUDE. TESTADO em Linux (WebGL por software): canvas 1920×1080, carregamento até a partida, HUD em 1920×1080 e 1100×800 (inspeção visual), smoke do player e benchmark sem erros. TESTAR: GPU real (por software o player caiu para cerca de 4 fps em 1080p, contra cerca de 35 no quadro antigo de 728×540; não vale como medida de hardware), 4K, tela cheia, toque/celular, balão de fala com zoom.

## Cena, itens e progresso, lógica extra em eventos (27/12/2026)
CRIADO. `npm test` 124/124, `tsc` e `vite build` sem erros; Chromium headless (Testar jogo): balão de emoção, animação, personagem criado, imagem, missão, pedir nome, loja com compra, salvar e formulários no editor. TESTAR: player (runtime Phaser), temporizador e HUD escondida jogando à mão, save/load de cena alterada, Windows.

## Configuração de diálogos (27/12/2026)
CRIADO. `npm test` 127/127, `tsc` e `vite build` sem erros; Chromium headless (Testar jogo e Telas): balão com foto provisória, escolha, estilo narrador e painel. TESTAR: som das letras audível, retrato e expressões enviados pela tela, voz e cor por personagem, player publicado, toque/celular.

## Bordas e grama da Ilha (27/12/2026)
CRIADO. `terreno.png` refeito (grama, caminho e areia): textura sem emenda, bordas retas e suaves, cantos arredondados; sem espelhamento de tiles em `pack-ground.ts`. Imagem do mapa conferida em Chromium headless (desenho do chão). Originais em `*.antes-bordas-retas.*`. Grama central repintada sem linhas internas. TESTAR: Studio e player.

## NPCs: caminhada, folhas e clique (27/12/2026)
CRIADO. Passeio aleatório próprio do Studio removido (vale o comportamento do personagem); direção mantida entre passos; folhas da Ilha realinhadas; `attend`/`talkTo` no core; botões Info e Diálogo sobre o NPC. `npm test` 127/127 e `vite build` sem erros. Testar jogo conferido em Chromium headless. TESTAR: player (runtime Phaser), toque, Windows.

## Modo simulação, sem personagem controlado (27/12/2026)

- CRIADO: `settings.control: "none"` (opcional; ausente mantém o personagem controlado). A ilha usa esse modo: Tavares, Conélio e Mira são moradores autônomos.
- TESTADO no Studio (navegador headless): os três andam, mostram os lados, e o clique no Tavares abre Info e Diálogo. `npm test` 127/127 e `vite build` ok.
- TESTAR: `packages/runtime-phaser/game.ts` (não há `game.html` no projeto para abrir o player). — **atualizado em 01/01/2027:** esse view foi apagado (decisão do criador); o jogo que o jogador abre é o `play.html`, sem botões de toque de celular por enquanto.

## HUD de jogo de gestão — etapa 1 (28/12/2026, Claude)

**CRIADO.** Campo opcional `project.economy` (moedas, itens, Inventário e Armazém com limite de espaços), `core/storage.ts` (transferir e vender), estoque compartilhado na simulação (produção vai para o Armazém; receitas usam o que o morador tem e depois o Armazém), `GameSave.store`, e `runtime-phaser/game-hud.ts/.css` ligado ao **Testar jogo** só quando o projeto tem `economy`.

Conferido: `tests/storage.test.ts`, `tsc` (restam só os erros antigos de `aria-pressed`), `vite build`, e Chromium headless (HUD principal, Inventário, Armazém com marcar e transferir, Moradores, Ficha, ordem, card, Esc).

**TESTAR:** controle real (Switch e outros), tela de toque, vender pela tela, salvar/carregar com a HUD aberta, telas pequenas.

**Falta:** Amizades, Loja, Mapa, Construir, Quem constrói, Obra, Rotinas, presentear, arrastar itens, cursor do controle no mapa, a HUD no runtime do ▶ Play.

**Falhas anteriores a esta mudança:** 6 testes de `authoring`, `characters` e `core` falham porque `examples/island/project.json` não tem mais os personagens `resident-a`/`resident-b`.


## HUD igual aos mockups, botões Nintendo e testes (28/12/2026, Claude)

- CRIADO/TESTAR: HUD redesenhada a partir de `Projects/island-demo/hud-referencia/` (principal, ordem, ficha, amizades, inventário, moradores, armazém). Fontes Fredoka e Nunito incluídas em `packages/runtime-phaser/fonts/` (licença OFL).
- Conferido por captura em 1280×800 no Chromium. Falta: controle real, toque, telas pequenas.
- Ainda sem dados na engine (aparecem como "?" ou desativados): gostos, jeito, corações, relações. Sem tela: loja, mapa, construir, quem constrói, obra, rotinas. O modo ordem não destaca os alvos.
- Engine: `pad:b0..b3` passam a significar os botões A, B, X, Y impressos no controle (troca automática em controles Nintendo, `padButton` em `core/input.ts`). CRIADO, com teste automático; TESTAR com controle real.
- `npm test`: 142/142. Os 6 testes que falhavam usavam `resident-a`/`resident-b`; testes e eventos de `examples/island/` usam agora `lina`/`noah`.


## Dicas de botões só com controle (28/12/2026, Claude)

- CRIADO/TESTAR com controle real: `body[data-device]` (`runtime-phaser/input.ts`) indica o último dispositivo usado; a HUD só mostra A/B/X/Y/L/R/ZL/ZR com controle. Com mouse/teclado há botões − + e ✕ equivalentes.

## Kit de interface e jogo fora do Studio (28/12/2026)

- CRIADO e TESTAR: `ui-kit.ts`/`ui-kit.css`, `project.hud` (cores, nome dos personagens, habilidades), `play.html`.
- Verificado em navegador headless 1280×800: HUD no Studio e em `play.html?projeto=...` sem erros de página; `npm test` 142/142; `vite build` gera `play.html`.
- Não testado: `play.html` publicado fora do servidor de desenvolvimento, controle real, toque, telas pequenas.

## Loja unificada com a economia (28/12/2026)

- CRIADO e TESTAR: `shop.open` abre a loja da HUD quando o projeto tem `economy`.
- Verificado em navegador headless (`play.html`, evento automático de teste): abrir, comprar, vender, fechar e o evento continuar; `npm test` 143/143.
- Não testado: controle real, toque, compra para o Armazém com Inventário cheio na tela, carregar partida durante a loja.
