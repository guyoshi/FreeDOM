# Arquitetura FreeDOM

## Decisões iniciais
- **AI-first, data-driven:** projeto em JSON versionado; ferramentas estruturadas, não automação de cliques.
- **Phaser 4.3 primeiro:** adaptação visual pertence a runtime-phaser. TypeScript no núcleo.
- **Sem promessa de port automático:** Unity implementará os contratos em C#, converterá coordenadas/renderização e reproduzirá fixtures. Um runtime único em JS não executa nativamente em Unity.
- **Separar motor e jogos:** exemplos no repositório durante a fundação; jogos reais serão repositórios/projetos separados com versão fixa do motor. Não criar repositórios adicionais ainda.
- **Composição antes de abstração prematura:** começar por funções concretas reutilizáveis; evitar um mega ECS ou editor genérico completo antes do primeiro jogo.

## Fluxo
Criador → IA ou editor visual → comandos compartilhados → validação/diff → dados autorais versionados → core → adaptador Phaser (ou futuro Unity).
A CLI é o primeiro acesso da IA. MCP futuro apenas expõe as mesmas funções, sem lógica de domínio. O editor não grava diretamente formatos privados.

## Índice / fonte de verdade
| Domínio | Fonte atual |
|---|---|
| Instruções para IA | AGENTS.md |
| Marca, logo, abertura e favicon | docs/BRAND.md, public/brand/, packages/brand/ |
| Escopo e andamento | docs/ROADMAP.md |
| Auditoria e roadmap AI-First | docs/ROADMAP-AI-FIRST.md |
| Contexto cirúrgico para IA (índice, código, query, edit, testes) | docs/AI_WORKFLOW.md, tools/agent/knowledge.ts, `npm run freedom -- context/code/query/edit/test` |
| Capacidades do motor (por domínio e intenção) | docs/CAPABILITIES.md, packages/core/capabilities.ts, npm run capabilities |
| Cena de teste isolada (P140): recorte por catálogo, sem tocar no projeto nem no save | docs/TEST_SCENE.md, packages/core/test-scene.ts, tools/agent/scene-test.ts, `npm run freedom -- scene …` |
| Compatibilidade Tinkos | docs/TINKOS_AUDIT.md |
| Dados/validação | packages/core/model.ts |
| Estado/movimento/salvamento inicial | packages/core/world.ts |
| RNG | packages/core/random.ts |
| Módulos por perfil | packages/core/modules.ts, npm run modules e docs/MODULES.md |
| Contrato de eventos | docs/EVENTS.md |
| Diagnóstico sprites | tools/sprites/walk_review.py |
| Ações de evento | packages/core/events.ts e npm run catalogue |
| Exemplo de conteúdo | examples/demo/ |
| Execução visual | packages/runtime-phaser/main.ts |
| Visual de construção e canteiro | docs/CONSTRUCTION-VISUAL.md, packages/runtime-phaser/construction-layout.ts e construction-visual.ts |
| Interface de autoria (Studio) | docs/STUDIO.md e packages/studio/ |
| Comandos de cenário e undo | packages/core/scene-editor.ts e history.ts |
| Simulação, ordens e pathfinding | packages/core/simulation.ts, tasks.ts, pathfinding.ts |
| Regras de simulação (schema) | packages/core/rules.ts |
| Edição de receitas | packages/core/event-editor.ts |
| Skills e atualizações Phaser | docs/PHASER.md |
| Bibliotecas e contrato visual | docs/LIBRARIES.md |
| Adaptador visual | packages/runtime-phaser/visuals.ts |
| Tratamento de sprites | tools/sprites/pipeline.py |
| Leases de recursos | packages/core/resources.ts |
| Coleção (livro de descobertas) | docs/COLLECTION.md, packages/core/collection.ts |
| Log da run (IA/jogabilidade) | docs/RUN_LOG.md, packages/core/run-log.ts |
| Instrumentação de progressão (playtest) | docs/RUN_LOG.md, packages/core/progression-metrics.ts |
| Primeiros passos orgânicos | docs/FIRST_STEPS.md, packages/core/first-steps.ts |
| Rotinas diárias e bloco produtivo | docs/DAILY_ROUTINES.md, packages/core/daily.ts |
| Tenda, acampamento de aventureiros e interior preto | docs/DAILY_ROUTINES.md, packages/core/camping.ts, packages/core/daily.ts, packages/core/game.ts |
| Mercado dos moradores | docs/MARKET.md, packages/core/market.ts |
| Animais de fazenda | docs/ANIMALS.md, packages/core/farm-animals.ts |
| Habilidades permanentes (níveis 2 e 4) | docs/ABILITIES.md, packages/core/abilities.ts |
| Clima, estações e onda de calor | docs/WEATHER.md, packages/core/weather.ts |
| Vento compartilhado (grama, folhas, nuvens, chuva) | docs/WIND.md, packages/core/wind.ts |
| Fotos do mapa e miniatura do save | docs/CAPTURE.md, packages/runtime-phaser/capture-frame.ts |
| Save: 3 ilhas, slots, autosave e IndexedDB | docs/SAVE.md, packages/studio/save-store.ts, packages/studio/save-slots.ts, packages/studio/save-screen.ts |
| Modo DEV e começo 0/0 | docs/DEV_MODE.md, packages/core/dev-mode.ts, packages/runtime-phaser/dev-panel.ts |
| O que o morador está fazendo | docs/ACTIVITY_LABEL.md, packages/core/activity-label.ts |
| Diálogos e primeiro contato | docs/DIALOGUES.md, packages/core/dialogues.ts |
| Catálogo de situações de fala e cobertura por morador | docs/DIALOGUES.md, packages/core/dialogue-catalog.ts, tools/dialogues.ts (`npm run dialogues`) |
| Mouse no mapa: arrastar a câmera, clique x arrasto, nome do objeto | docs/STUDIO.md, packages/runtime-phaser/map-pointer.ts, packages/runtime-phaser/name-tag.ts, Game.nameAt |
| Arrastar itens entre as caixas do HUD (armazém, inventário, mochila) | docs/STUDIO.md, packages/core/drag-drop.ts, packages/runtime-phaser/game-hud.ts |
| Tela de loading (barreira da abertura) | packages/studio/preload.ts, packages/studio/sim-view.ts (`whenBooted`) |
| Tela de título e ilhazinha viva | docs/TITLE.md, packages/core/title-screen.ts, packages/studio/title-screen.ts |
| Natureza: ninhos, colmeias, formigueiros | docs/NATURE.md, packages/core/nature.ts |
| Cachoeira (paredão, espuma, som) | docs/WATERFALL.md, packages/core/waterfall.ts |
| Nadar (planejado) | docs/SWIMMING.md, packages/core/daily.ts |

## Formato universal v1 (protótipo)
Uma cena ortogonal, tiles em ordem de linha, origem superior esquerda, x direita/y baixo, unidades lógicas inteiras em tiles; tileSize expressa pixels de apresentação. Colisão separada de terreno decorativo. IDs estáveis de projeto, cena e entidade. Estado salvo contém schemaVersion, projeto, cena, tick e entidades. Runtime atual aceita somente uma movimentação ortogonal por comando; pathfinding virá em módulo separado. Estados de produção não devem ser serializados como instâncias do Phaser.

## Eventos e câmera
Ações disponíveis e schemas: npm run catalogue (autoridade em events.ts). Registro único define semântica, validação e delegação ao adaptador. O runner valida a receita inteira antes de agir; executa na ordem, aguarda efeitos assíncronos, e libera lock interno ao concluir/erro. Não é ainda um sistema completo de recuperação/cancelamento: uma falha depois de um efeito pode ter efeitos parciais. O adaptador demo mostra diálogo modal, move câmera e bloqueia comandos de gameplay enquanto a sequência está ativa.
v0.4: condições simples, escolhas e receitas por referência, estado persistente, validação de grafo; veja docs/EVENTS.md. A seguir: gatilhos, parâmetros tipados, escopo, execução paralela explícita, controle de input e tempo com tokens de lock, cancelamento e restauração garantida, política de salvamento no meio do evento. Sem eval/código arbitrário no JSON.
Câmera completa: follow suave com look-ahead, limites por viewport, zoom, alvo secundário, pan, shake, fade, presets, easing, retorno a controle e prioridade/stack. Camera system central; eventos solicitam intenções, nunca manipulam diretamente Phaser por cena. O foco/reset inicial é apenas a primeira fatia, não o port integral de CameraFollow.

## Portabilidade
Mapa → Unity Tilemap/colliders; coordenadas e pivôs convertidos por adaptador; assets originais e manifesto de frames compartilhados. Eventos esperam a mesma ordem e resultado, mesmo catálogo e JSON. RNG usa operações de 32 bits e vetor golden. Saves têm versão; futuros formatos exigem migração e testes. Evitar física de engine como autoridade de simulação quando o jogo depender de resultados determinísticos.

- Autoria de workspace/módulos: packages/core/authoring.ts, tools/author.ts, docs/AUTHORING.md; Studio consome workspace.
- Templates de evento e condições: packages/core/event-templates.ts, conditions.ts, docs/EVENTS.md.
- Atlas/animações: packages/core/sprite-animation.ts; tools/sprites/editor_bridge.py chama pipeline e QA; packages/runtime-phaser/sprite-animations.ts; docs/SPRITE_STUDIO.md.

- Efeitos e áudio: packages/core/effects.ts (schemas, mixer, presets e manifesto), packages/runtime-phaser/effects.ts (adaptador e ciclo de vida) e packages/studio/effects-view.ts (autoria, aba Efeitos do Studio). docs/EFFECTS.md.

- v0.8: core/lighting.ts (relógio matemático e DDA), runtime-phaser/day-clock.ts, audio-mixer.ts (serviços por Game), shaders.ts, scene-transition.ts, normal-textures.ts e map-preview.ts. Projeto v1 ganha occluders e startEffectsId opcionais; Studio integra efeitos via iframe de mesma origem e histórico/validação de workspace.

- Moradores que podem chegar: cadastro no Elenco com condição de desbloqueio configurável (casa vazia, item guardado, dia X, missão feita); regra de cada jogo fica nos dados, nada de regra da ilha no núcleo. Ver [RESIDENT_UNLOCKS.md](RESIDENT_UNLOCKS.md).
- Colocação e estágios por interação: `packages/core/placements.ts`, catálogo de itens em `storage.ts`, `Game.placeItem/orderPlacement`, fila de simulação e `GameSave.placements`. Ver [CULTIVATION.md](CULTIVATION.md) (o conteúdo de ilha é configurado separadamente).
