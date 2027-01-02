# FreeDOM AI-First — auditoria e roadmap consolidado

Origem: missão do criador ("motor com mais funções", 01/01/2027), que pede auditoria, classificação
e roadmap antes de programar. Base: ficha **P110** e o plano de 31/12 (fases 0 a 7), `docs/AGENT.md`,
`docs/ROADMAP.md`. Este documento é o retrato do que **existe de verdade** e do que **falta**, por
lote. Junto com `ROADMAP.md` (sequência de desenvolvimento) e `PENDENCIAS.md` (no jogo), conta a
mesma história — sem duplicar o texto dos outros.

Regra de leitura: **existe** = código + teste no motor; **parcial** = funciona em parte ou só em
documento/protótipo; **criar** = não há nada; **decisão** = depende do criador.

## Complemento aprovado em 01/01/2027 (planejado, não implementado por este registro)
A [missão AI-first de autoria universal, eventos, efeitos e testes](PROMPT_AI_FIRST_PRODUCAO.md) refina a ordem dos lotes A–F, sem alterar o estado das entregas documentadas abaixo. A biblioteca de [referências externas](REFERENCIAS-EXTERNAS.md) é consultável na CLI existente. Gui aprovou editor universal de UI, autoria dos editores via eventos onde possível, hooks de apresentação, aprimorar o vento compartilhado com sprites existentes, QA por etapas, referência visual, fila pesada, testes negativos, medições e continuidade entre IAs.
Prioridade: (1) fundação e contexto; (2) referências; (3) UI universal e gate da janela de inventário em três resoluções; (4) cenas/QA; (5) editores e conteúdo por eventos; (6) efeitos/vento; (7) metodologia visual, simulação e balanceamento; (8) criação por prompt; (9) distribuição; (10) benchmark desde o início; (11) pipeline artístico opcional; (12) **3D não aprovado, somente pesquisa futura**. Sem reabrir entregas prontas nem paralisar frentes independentes autorizadas: auditar e consumir o estado da main e combinar responsáveis. 3D não é requisito para 1.0 2D. Detalhes e critérios no prompt.

## 1. Linha de base medida (01/01/2027, v0.8.0)

| Área | Números | Fonte real |
|---|---|---|
| `packages/core` | 133 arquivos · 17 278 linhas · 1 481 exports | contagem de linhas de 01/01 |
| `packages/runtime-phaser` | 68 arquivos · 8 279 linhas | idem |
| `packages/studio` | 60 arquivos · 11 277 linhas | idem |
| `tools` | 32 arquivos · 2 964 linhas | idem |
| `tests` | 151 arquivos · 10 580 linhas | idem |
| `docs` | 43 documentos `.md` | pasta `docs/` |
| Catálogo de ações de evento | 77 ações | `npm run catalogue` |
| Catálogo de módulos | 20 módulos (dependência/perfil, não capacidade) | `npm run modules` |
| Skills para IA | 35 pastas em `.agents/skills` (Phaser, motor, sprites, efeitos, módulos) | pasta |
| Maior arquivo | `packages/core/game.ts` · 5 069 linhas | contagem de linhas de 01/01 |
| Índice de contexto da CLI | 494 arquivos (inclui `docs/` e skills) · índice quente em 160 ms | `docs/AI_WORKFLOW.md` |

A contagem da tabela é do código (packages + tools + tests = 447 arquivos, 50 425 linhas). O índice
de contexto da CLI varre um conjunto maior, porque também lê `docs/` e `.agents/skills`.

Ambiente: Phaser 4.3.0, Zod 4.6.7, TypeScript 5.8.3, Vite 6.4.6, Node ≥ 24. Nenhuma dependência
nova nesta auditoria.

## 2. Inventário do que o motor já tem

| Área | Estado | Onde |
|---|---|---|
| Relógio, ciclo de execução, turno | existe | `core/simulation.ts`, `core/game.ts`, `core/daily.ts`, `runtime-phaser/day-clock.ts` |
| Estado e persistência | existe | `core/world.ts`, `core/storage.ts`, `core/placements.ts`, `studio/save-store.ts`, `docs/SAVE.md` |
| Entrada | existe | `core/input.ts`, `core/key-bindings.ts`, `runtime-phaser/input.ts` |
| Movimento, colisão, caminho | existe | `core/movement.ts`, `core/collision.ts`, `core/pathfinding.ts`, `core/behavior.ts` |
| Eventos, condições, diálogo | existe | `core/events.ts` (77 ações), `core/conditions.ts`, `core/dialogues.ts`, `core/dialogue-catalog.ts` |
| Registradores e validação | existe | `core/model.ts` (Zod), `core/rules.ts`, `tools/validate.ts`, `docs/VALIDATION.md` |
| RNG e resumo de estado | existe | `core/random.ts`, `core/rng.ts`, `core/digest.ts` |
| Módulos e perfil | parcial | `core/modules.ts` (catálogo), `core/authoring.ts` (seleção no workspace), `docs/MODULES.md` |
| Autoria por comando | existe | `tools/author.ts`, `tools/scene-edit.ts`, `tools/effects.ts`, `docs/AUTHORING.md` |
| Studio visual | parcial | `packages/studio/` (60 arquivos), `docs/STUDIO.md` |
| Efeitos, luz, clima, áudio | existe | `core/effects.ts`, `core/lighting.ts`, `core/weather.ts`, `runtime-phaser/audio-mixer.ts`, `docs/EFFECTS.md` |
| Sprites e animações | existe | `core/sprite-animation.ts`, `tools/sprites/pipeline.py`, `core/sprite-check.ts`, `docs/SPRITE_STUDIO.md` |
| Agente (abrir, jogar, medir) | existe | `tools/freedom.ts`, `tools/agent/*`, `docs/AGENT.md` |
| Simulação sem tela | parcial | `tools/simulate.ts`, `tools/stress-sim.ts`, `game.ts --deterministic` |
| Desempenho | parcial | `core/perf.ts`, `tools/benchmark-core.ts`, `agent perf`, `docs/PERFORMANCE.md` |
| Catálogo de capacidades | existe (45 capacidades, 01/01) | `packages/core/capabilities.ts`, `npm run capabilities`, `docs/CAPABILITIES.md` |
| Prefabs/componentes | existe (01/01: prefabs, variantes e ajustes) | `packages/core/prefabs.ts`, `npm run prefabs`, `docs/PREFABS.md` |
| Templates de gênero | criar | — (só `examples/demo`, fixture) |
| Balanceamento | criar | — (`stress-sim` mede CPU, não economia) |
| Exportar jogo independente | criar | — (`npm run build` é da engine) |
| Contexto para IA (índice, código, query, edit, testes) | existe | `tools/agent/knowledge.ts`, `npm run freedom -- context/code/query/edit/test`, `docs/AI_WORKFLOW.md` |

## 3. Classificação das propostas da missão

Estados: **existe** · **parcial** · **ampliar** · **criar** · **não se aplica** · **decisão**.

| § | Proposta | Estado | Por quê / onde | Próximo passo |
|---|---|---|---|---|
| 2 | Preservar Phaser 4; sem migração automática | não se aplica | É regra de trabalho, já cumprida: Phaser 4.3.0 | — |
| 4 | Núcleo compacto (relógio, estado, entrada, eventos, validação, recursos) | parcial (01/01: três passos dados) | `core/game.ts` foi de 5 206 para 4 635 linhas (−571, −11,0%): DEV (273 linhas) para `core/game-dev.ts`, lixo/reciclagem (170) para `core/game-waste.ts` e tarefas/pausas dos moradores (203) para `core/game-tasks.ts`; a classe ficou com uma porta tipada por método | Repetir o mesmo tamanho noutro bloco coeso (marcos e conquistas são da frente Oráculo: combinar antes); medir acoplamento com `context impact`; **sem refatoração massiva** |
| 5 | Biblioteca de capacidades por domínio, com ID/API/schema/exemplo/estado | parcial (47 capacidades, 01/01) | `packages/core/capabilities.ts` + `npm run capabilities`: 47 capacidades (34 prontas, 10 parciais, 3 por fazer), busca por intenção, 7 testes que cobram arquivo/teste/ação de verdade | Ampliar por etapa (ainda fora: animação de sprites, cutscene, sons de passos, ferramentas de autoria); ligar ao Studio e a um MCP futuro |
| 6 | Gerenciador real de módulos (ativar, resolver dependência, excluir do build) | parcial (01/01: runtime vivo respeita som, luz e partículas) | `module-gate.ts` + `module-wiring.ts`; no `sim-view` (runtime vivo) sem áudio nada toca nem é baixado, sem luz a cena fica clara e sem partículas nada de clima/folhas/pegadas (os bichos continuam); `node tools/modules.ts <projeto>` mostra o que liga | Filtros: o jogo não aplica filtro de câmera (a trava vale na prévia do Studio). **Falta** o pacote menor, que **não** vem dos módulos (ver a conta em MODULES.md: Phaser é 1,5 MB de 3,3 MB) |
| 7 | Prefabs e componentes universais | existe (01/01: prefabs, variantes e ajustes) | `packages/core/prefabs.ts` + `npm run prefabs` + `docs/PREFABS.md`: base → variante → ajuste individual, com `prefabProblems` apontando id repetido e ajuste em campo inexistente | Falta a tela no Studio (hoje é dado + CLI) e usar prefab dentro de um template de gênero |
| 8 | Ferramentas de autoria completas | parcial | Studio tem cenário, elenco, personagens, sprites, eventos, efeitos, sistema e UI; **faltam** timeline de cutscene, animação/estado, interface responsiva, economia, missões, localização | Consolidar o que existe antes de tela nova; cada operação do Studio com equivalente na CLI |
| 9 | Pipeline de criação por prompt (17 passos) | criar (peças: parcial) | Há `author create`, `freedom agent`, benchmark; **não** há especificação de jogo, escolha de módulos nem protótipo automático | Especificação de jogo em JSON + roteiro de protótipo, partindo dos templates do §10 |
| 10 | Templates de gêneros jogáveis | criar | Só `examples/demo` (duas pessoas no mapa) | Um gênero por vez, com teste e doc; declarar suporte só com template jogável |
| 11 | Direção artística e catálogo de assets | parcial | `tools/sprites/pipeline.py`, `sprite-check.ts`, `docs/SPRITE_STUDIO.md`, `docs/ASSETS.md` no jogo | Manifesto de identidade visual por jogo e checagem de assets (duplicado, não usado, referência quebrada) **feitos no C4** (`docs/ASSETS-ID.md`); falta a tela no Studio e a conferência de imagem em disco |
| 12 | Memória e contexto inteligente | **entregue** (outra sessão, 01/01) | `tools/agent/knowledge.ts` + CLI `freedom`: índice incremental por hash, `context <domínio>`, `code read/references/impact/outline`, `query` nas coleções do projeto, `edit --dry-run`, `test affected` (`docs/AI_WORKFLOW.md`) | Falta: memória estruturada por projeto (visão, decisões, estado), consulta por intenção e busca por texto livre nos dados |
| 13 | Orquestração por especialidades | criar | Nada persistente; `.agents/skills` cobre parte do "como fazer" | Fluxos em documento/skill, **uma IA em etapas**; delegação paralela só se o criador autorizar |
| 14 | Simulação determinística sem tela | parcial | RNG semeado, `digest`, `--deterministic` + `step` + `replay`; `simulate.ts` e `stress-sim.ts` rodam no Node. **Fora da semente**: clima, relâmpago, eventos, título | Simular o jogo inteiro no Node (sem navegador), com registro de ações e hash |
| 15 | Simulador de balanceamento | criar | `stress-sim.ts` mede custo de CPU, não economia | Agentes sintéticos e métricas (tempo até desbloqueio, fluxo de moedas, gargalo); o jogo da ilha é o projeto de validação |
| 16 | Testes, playtesting e autocorreção | parcial (avançado) | Fases 1–4 do agente prontas; cenários no repositório do jogo (fase 5) | Seções de inspeção de jogo (inventário, tarefas, economia), cenários em lote e comparação de estados |
| 17 | Recursos e desempenho | parcial | `perf.ts`, `benchmark-core.ts`, `agent perf`, `particle-budget.ts`, `ground-lod.ts`, `docs/PERFORMANCE.md` | Medir tamanho de build por módulo; ativação seletiva (depende do §6) |
| 18 | Integração com qualquer IA | **parcial, e o guia está feito** (02/01, F2) | CLI `freedom` com `--json`, catálogo, 35 skills e `llms.txt` na raiz (dois minutos, quatro passos do primeiro dia, cobrado por `tests/guide.test.ts`) | MCP (fase 11) **adiado pelo criador** (02/01) até depois da comparação de tokens/fatura |
| 19 | Publicação e independência | criar | `npm run build` gera a engine; não há export de jogo com os módulos usados | Exportar jogo (web primeiro) com assets, módulos e instruções; **decisão** do criador sobre formatos e plataformas |
| 20 | Benchmarks competitivos contínuos | **feito o roteiro de criação** (02/01, F3) | `npm run bench`: nove tarefas originais e repetíveis, cada uma medida (tempo, tamanho, código novo 0, reuso, erros, se fecha) — `docs/BENCHMARKS.md`; `tools/benchmark-core.ts` + CI seguem medindo a fixture | Tokens e custo **não** são medidos: decisão adiada do criador |

## 4. Roadmap consolidado por lote (com gate mensurável)

Cada item só está **feito** quando o gate é observável. Números de linha e de arquivo saem de
contagem de linhas (conferida em 01/01) e do `npm run freedom -- benchmark --json`; tempos, de
`npm run freedom` na própria máquina.

### Lote A — Fundação AI-First

| # | Item | Estado | Gate mensurável |
|---|---|---|---|
| A1 | Auditoria e classificação | **feito** 01/01 | Este documento com números medidos e fonte por linha |
| A2 | Mapa do código, símbolo, referências, impacto e consulta de dados | **feito** (outra sessão, 01/01) | Índice de 494 arquivos, quente em 160 ms, 0 reparsados (`docs/AI_WORKFLOW.md`); `code`/`query` com `tests/agent-knowledge.test.ts` |
| A3 | Índice incremental (cache) do mapa | **feito** (outra sessão, 01/01) | Cache por hash em `.local/`, medido no `docs/AI_WORKFLOW.md` |
| A4 | Memória estruturada por projeto | a fazer | Um arquivo por projeto (visão, decisões, estado, próximo passo) lido num comando; nada duplicado de `PENDENCIAS.md`/planejamento |
| A5 | Fechar a fase 5 do agente | parcial | Cenários de mercado, construção/interiores e eventos passando no jogo de verdade |
| A6 | Guia curto de entrada (`llms.txt`) | **feito** (02/01, junto com o F2) | Um agente externo, só com o guia, abre projeto, consulta capacidade, testa e gera build — `tests/guide.test.ts` roda os passos de verdade (menos o build, que leva 22 s e roda no CI) |

### Lote B — Arquitetura modular

| # | Item | Estado | Gate mensurável |
|---|---|---|---|
| B1 | Catálogo de capacidades por domínio e por intenção | **feito (v1)** (01/01: 57 capacidades) | `npm run capabilities -- find "câmera"` devolve estado real; 57 capacidades (43 prontas, 11 parciais, 3 por fazer); teste reprova arquivo/teste/ação que não existe. Cresce conforme o motor ganha capacidade nova (entraram `prompt-prototype`, `visual-identity`, `event-editor`, `character-animation`, `cutscene-timeline`, `responsive-ui`, `economy-screen` e `quest-screen`) |
| B2 | Ativação efetiva de módulos (só o que o jogo usa) | **feito** (01/01: som, luz e partículas no runtime vivo; pacote do jogador 3 078 KB / 960 KB gzip) | No `sim-view` (runtime vivo) e na tela de título: sem áudio nada toca nem é baixado, sem luz a cena fica clara, sem partículas nada de clima/folhas/pegadas (os **bichos continuam**) — 15 testes + build verde. **Filtros**: o jogo não aplica filtro de câmera (a trava vale na prévia do Studio). **Pacote**: renderizador agora usa o Phaser já minificado (3 433 → 3 078 KB brutos). **Corte por projeto** (um jogo sem pesca baixar menos) fica como decisão: precisa de build por projeto e das regras separadas (B4) |
| B3 | Prefabs, variantes e overrides | **feito** (01/01) | Um template usa prefab sem duplicar código; override individual coberto por teste |
| B4 | Núcleo compacto: separar `core/game.ts` por responsabilidade | **em andamento** (01/01: DEV, lixo, tarefas, fazenda e pesca fora; 5 206 → 4 658) | `game.ts` menor em passos pequenos, suíte verde em cada passo, sem mudar comportamento. Já saíram: `game-dev.ts`, `game-waste.ts`, `game-tasks.ts`, `game-farm.ts`, `game-fishing.ts` |

### Lote C — Produção por IA

| # | Item | Estado | Gate mensurável |
|---|---|---|---|
| C1 | Templates de gêneros jogáveis (um por vez) | **em andamento** (2 de 3: Colônia e Aventura, 01/01) | Dois templates jogáveis, cada um com teste e doc: Colônia (colher, ordens, descanso e fome sozinhos, cesta) e **Aventura** (gruta de duas câmaras, bilhete → chave → portão trancado → tesouro, sem fome nem sono); `tests/genre-templates.test.ts` 9/9. Falta o terceiro (fazenda de venda) |
| C2 | Especificação de jogo validada por schema | **feito** (01/01) | `packages/core/game-spec.ts` + `npm run spec -- schema\|example\|check\|build`: ficha em JSON aceita pelo Zod estrito (campo desconhecido é erro com o nome do campo), convertida em workspace e conferida pelo validador do projeto; `tests/game-spec.test.ts` 6/6; `docs/SPEC.md` |
| C3 | Roteiro prompt → protótipo (17 passos da missão) | **feito** (01/01) | `packages/core/prompt-game.ts` + `npm run prompt -- "<pedido>" [--out jogo.json]`: pedido em português ou inglês → 17 passos medidos → jogo validado e jogável (`tests/prompt-game.test.ts` 8/8, `docs/PROMPT-GAME.md`); benchmark `freedom benchmark` ganhou `promptToPrototype` e `promptToPrototypeEn` (tempo até o protótipo jogável) |
| C4 | Manifesto de identidade visual e catálogo de assets | **feito** (01/01) | `packages/core/visual-identity.ts` (manifesto por jogo em `settings.identity`, declarado ou derivado) + `packages/core/asset-audit.ts` + `npm run assets -- identity\|audit\|catalogue <projeto>`: o relatório acusa imagem duplicada, imagem/peça sem uso e referência quebrada (`tests/assets.test.ts` 6/6, `docs/ASSETS-ID.md`) |

### Lote D — Ferramentas de autoria

Ordem sugerida, reaproveitando o Studio: lógica visual (já há editor de eventos), animação e
transições de estado, cutscene com timeline, interface responsiva, economia, missões, localização.
Gate de cada uma: operação no Studio **e** comando equivalente na CLI, com o mesmo validador.

| # | Item | Estado | Gate mensurável |
|---|---|---|---|
| D1 | Lógica visual: o editor de eventos igualado na CLI | **feito** (01/01) | `npm run events -- actions\|action\|list\|show\|check\|add\|rename\|remove\|link\|step add\|move\|remove <workspace> [--apply] [--json]` com as mesmas funções puras do editor do Studio (`core/event-editor.ts`), ensaio por padrão e o validador do workspace antes de gravar; `tests/events-cli.test.ts` 5/5; `docs/EVENTS-CLI.md` |
| D2 | Animação e transições de estado | **feito** (01/01) | Clipes por estado (parado, andando, trabalhando…) no Studio (seletor de estado + 4 lados + prévia do estado) e na CLI (`npm run characters -- <projeto> clip\|entry\|show`), sobre as mesmas funções puras (`core/animation-state.ts`, `core/character-editor.ts`); o quadro de descanso é o que o ciclo repete, então a caminhada começa e descansa nele e quem para fica de pé (nunca com o pé no ar); `tests/animation-state.test.ts` 6/6; `docs/ANIMATION.md` |
| D3 | Cutscene com timeline | **feito** (01/01) | Linha do tempo (fala, câmera, espera, efeito) em `npm run cutscene -- list\|show\|new\|add\|move\|remove\|skippable\|check` e na aba Cinema do Studio, sobre as mesmas funções puras (`core/cutscene.ts`); a cutscene é receita de evento com `skippable`, roda no mesmo executor do jogo e o `EventRunner` a encerra como pulada (`tests/cutscene.test.ts` 5/5); `docs/CUTSCENE.md` |
| D4 | Interface que se ajusta à tela (responsiva) | **feito** (01/01) | A tela cresce junto com a janela (`--ui-zoom` = largura/1920, mínimo 0,6, publicada pelo renderizador e aplicada em `.ui-screen`); a conferência "cabe na tela?" (`core/ui-fit.ts`) mede cada tela em 1280×720, 1920×1080 e 2560×1440 pela mesma conta no Studio (aba Telas), em `npm run ui-fit` e em `tests/ui-fit.test.ts` (4/4), acusando sobra, corte e sobreposição; `docs/UI-FIT.md` |
| D5 | Economia como tela visual | **feito** (01/01) | Aba Economia no Studio (moedas, ofertas da loja, preços, custos de obra/peça/terreno e desbloqueios com o marco da Jornada em palavras, filtro e "o que não fecha") sobre `core/economy-screen.ts` (`economyScreen`, `editEconomy` — tudo ou nada, `validateProject` no fim); `npm run economy -- show|check|offer|take-offer|price|cost|unlock [--apply] [--json]` com a mesma conta; `docs/ECONOMY-SCREEN.md`; `tests/economy-screen.test.ts` (4/4) |
| D6 | Missões como tela visual | **feito** (01/01) | Missão como dado em `project.quests` (`core/quests.ts`): passos com objetivos no mesmo idioma dos marcos (rótulo, medida, quantos, `of`, `items`) e recompensa (itens, moedas, desbloqueios); aba Missões no Studio (`studio/quests-view.ts`) e `npm run quests -- list|show|check|new|step|goal|drop|reward|giver|from [--apply] [--json]` sobre `core/quest-screen.ts` (`questScreen`, `editQuests` — tudo ou nada, `validateProject` no fim), com o "não fecha" auditando objetivos pelo `auditProgression` dos marcos; `docs/QUESTS.md`; `tests/quests.test.ts` (4/4). "Missões" saiu de "Em breve" |
| D7 | Localização | **feito** (01/01, 3 rodadas: tabela → falas → telas do motor inteiras) | Tabela de textos do projeto (`project.localization`, `fallback` + `translations`), catálogo de chaves (`core/localization.ts`: falas, escolhas, itens, missões, marcos, telas, nomes e as frases do motor como `motor:<chave>`), leitura e edições (`core/localization-screen.ts`), painel **Idiomas** em Sistemas, `npm run lang -- keys|missing|set|remove|check`, telas do projeto traduzidas (`renderScreen(..., translate)`), **falas + nome de quem fala + rótulos das escolhas** no caminho do evento (`studio/preview.ts` + `textTranslator`) e **os textos do próprio motor fora do código** (`core/strings.ts`: ~460 frases; HUD, janela da casa, mapa, teclas, treino, garrafa, avisos, caixa de fala, tela de título, tela de salvar, dicas de descoberta e marcos pedindo `t()/tx()`); `docs/LOCALIZATION.md`; `tests/localization.test.ts`, `tests/engine-texts.test.ts` (contrato de completude). As frases com nome ou número são **modelo com marcador** (`{preco}`, `{nome}`) preenchidas por `tf()`; fica fora da tabela, de propósito: painel de desenvolvimento, mensagens do editor/Studio e exceções internas — capacidade `localization` **integrada** |

### Lote E — Qualidade e autonomia

| # | Item | Estado | Gate mensurável |
|---|---|---|---|
| E1 | Simulação determinística do jogo no Node (sem navegador) | **feito** (01/01) | Dois processos com a mesma semente dão o mesmo hash; 30 dias de jogo simulados sem render — `core/sim-runner.ts`, `npm run sim`, `tests/sim-runner.test.ts` (5 testes), `docs/SIMULATION.md` |
| E2 | Simulador de balanceamento | **feito** (01/01) | Relatório com tempo até desbloqueio, fluxo de moedas e gargalo, repetível por semente — `core/sim-balance.ts`, `npm run balance`, `tests/sim-balance.test.ts` (5 testes), `docs/SIMULATION.md` |
| E3 | Inspeção de jogo e cenários em lote | **feito** (01/01) | Inventário, tarefas e economia legíveis pelo agente; lote compara estados — `core/sim-inspect.ts`, `core/sim-batch.ts`, `npm run inspect` (+ `--batch`), `tests/sim-inspect.test.ts` (5 testes), `examples/sim/lote.json`, `docs/SIMULATION.md` |
| E4 | Desempenho por módulo | **feito** (01/01) | Tamanho de build e custo por turno medidos antes/depois de ligar cada módulo — `core/module-cost.ts`, `npm run cost`, `tests/module-cost.test.ts` (4 testes), `docs/PERFORMANCE.md` |

### Lote F — Distribuição e interoperabilidade

| # | Item | Estado | Gate mensurável |
|---|---|---|---|
| F1 | Exportar jogo independente (web primeiro) | **feito** (01/01) | Build do jogo roda sem Studio, sem conta e sem chave de IA — `core/export-game.ts`, `npm run export`, `tests/export-game.test.ts` (4 testes, servindo a pasta de verdade), `docs/EXPORT.md` |
| F2 | Guia para agentes + MCP opcional | **feito o guia** (02/01); MCP adiado pelo criador em 02/01; toque no celular estacionado em 02/01 — jogo é para PC | Um agente externo, só com o guia (`llms.txt`, 76 linhas, 5 239 bytes), abre o projeto, consulta uma capacidade, testa e chega ao build — `tests/guide.test.ts` (4 testes: tamanho, comando e caminho que existem de verdade, os passos rodando, nada prometido que o motor não tem); capacidade `ai-guide` |
| F3 | Benchmarks competitivos | **feito** (02/01) | Nove tarefas originais e repetíveis, medidas uma a uma: tempo (mediana de N rodadas), tamanho da saída, código novo (0 nas nove), peças reaproveitadas, erros e se o resultado fecha — `core/creation-bench.ts`, `npm run bench`, `tests/creation-bench.test.ts` (5 testes), `docs/BENCHMARKS.md`; capacidade `creation-benchmark` |

**Pendência do lote F declarada e estacionada (02/01/2027):** o **toque no celular** (botões na tela
para jogar com o dedo) no `play.html`. O criador confirmou em 02/01 que **o jogo dele é para PC**, então
isto **sai da fila**: só volta se o jogo for publicado na internet para alguém abrir no celular. Vale
dizer: na exportação (F1) quem serve os arquivos é o `servir.mjs` na máquina — o celular nem rodaria
o servidorzinho; o toque só faria falta com o jogo hospedado online.

## 5. Decisões do criador (respondidas em 01/01/2027)

1. **Runtime antigo**: **apagar de vez**. O alvo exato é conferido por referência antes de apagar.
2. **Publicação**: **web (navegador) e desktop (Steam etc.)** — os dois. Ordem: o web sai primeiro
   porque o motor já roda nele; desktop depois, validado.
3. **MCP**: **depois** da CLI consolidada (como recomendado). Em 02/01/2027 o criador confirmou
   **adiar** o MCP (fase 11) até depois da comparação de tokens/fatura com DeepSeek/Cline: a CLI
   já serve o agente sozinha, e o MCP não encurta o que a IA lê. Quando vier, vem enxuto (ler e
   ensaiar edição), reusando as funções da CLI, sem lógica nova.
4. **Custo/tokens nos benchmarks**: **registrar à mão**. O motor mede tempo, código novo, reuso,
   erros e build; o custo real de token vem do provedor de IA de quem roda.
5. **Duas IAs ao mesmo tempo**: **autorizado**, desde que cada uma saiba o que a outra fará. Regra:
   antes de mexer em área da outra, consumir o que existe ou registrar a pendência no dono.
6. **Balanceamento**: **o jogo da ilha é o projeto de validação** do Lote E.
7. **Adiados por escolha do criador (01/01/2027), para não esquecer:** o **terceiro gênero**
   (fazenda de venda, que fecha o C1) e o **corte do pacote por projeto** — o mesmo **corte fino por
   jogo**: enxugar a pasta exportada levando só o que aquele jogo usa (build por projeto + núcleo
   separado — aberto no B2; o que o termo quer dizer, com os tamanhos do jogo da ilha, em
   `docs/EXPORT.md`). Ficam registrados aqui e nas linhas B2 e C1 do roadmap.

### Divisão de trabalho combinada com a sessão Oráculo (01/01/2027)

| Frente | Responsável |
|---|---|
| Motor econômico para IA (contexto, consulta granular, edição validada, testes seletivos) | Oráculo |
| Marcos: origem explícita de desbloqueio, conquistas, descobertas | Oráculo |
| Unificação dos ícones (resolver compartilhado; HUD, relógio, clima, notificações, diálogos, balões) | Oráculo |
| Capacidades por domínio, gerenciador real de módulos, prefabs, autoria, pipeline por prompt | Cline `[Grok]` |
| Templates de gênero, direção artística/assets, memória por projeto, orquestração | Cline `[Grok]` |
| Simulação determinística, balanceamento, desempenho, exportação, MCP, benchmarks | Cline `[Grok]` |

Regra das duas: a frente do Cline **consome** contexto/query/edit/marcos/ícones e nunca cria segundo
sistema; correção nessas partes é pendência para o Oráculo validar.

## 6. Registro de entregas (o que foi feito, medido, e o que ficou)

### 01/01/2027 — Lote A: auditoria, classificação e roadmap (e um duplicado evitado)

**O que já existia:** 447 arquivos de código e teste (50 425 linhas), 77 ações de evento, 20 módulos
no catálogo, agente com fases 1–4 prontas. **No mesmo dia**, a outra sessão (Oráculo, Linux) já
tinha entregue na CLI o contexto cirúrgico (`053513e`): índice incremental por hash, `context`,
`code read/references/impact/outline`, `query`, `edit --dry-run`, `test affected` e `benchmark`,
medidos em `docs/AI_WORKFLOW.md`.

**O que esta sessão entregou:** `docs/ROADMAP-AI-FIRST.md` — auditoria medida, classificação das 18
seções da missão (existe / parcial / criar / decisão), roadmap por lotes A–F com gate mensurável e
seis decisões para o criador; mais os apontadores em `docs/ARCHITECTURE.md`, `docs/ROADMAP.md` e na
ficha P110 do planejamento do jogo. Nenhuma linha de código do motor foi mudada no fim.

**Duplicado evitado:** antes de descobrir o trabalho da outra sessão, esta sessão começou um comando
próprio de contexto (mapa de código, símbolo, referências, impacto, `data shape|get|find`), com
9 testes passando. Ele **foi removido** junto com a documentação e o script do `package.json`: dois
sistemas para a mesma pergunta contrariam a regra "sem versões paralelas". Ficaram como referência
os números que ele mediu — 447 arquivos/50 425 linhas; raiz de um projeto de 19,5 MB em 1 048 bytes;
18 ocorrências de "Bancada" com o caminho de cada uma; `impact` de `behavior.ts` com 5 diretos e 37
testes alcançados.

**Testado de verdade:** `node --test tests/context.test.ts` → 9/9 antes de remover; `npx tsc --noEmit`
→ 0 erros (com a ferramenta e depois de removê-la); `npm test` (suíte inteira, sem o teste removido)
→ **774 testes, 774 passando, 0 falhas**, 62,7 s nesta máquina.

**Problemas encontrados na auditoria (não corrigidos hoje):**
- `core/game.ts` com 5 069 linhas: maior risco de acoplamento do núcleo (Lote B, item B4).
- `tools/stress-sim.ts` cita as espécies de animais do jogo da ilha no código do motor; o teste de
  fronteira não pega (só barra nome de jogo e caminho), mas contraria "engine ≠ jogo".
- Duas IAs trabalharam no mesmo tema no mesmo dia sem combinar: a missão pedia auditoria **antes** de
  programar. Fonte única do fluxo de IA passa a ser `docs/AI_WORKFLOW.md`.
- `query` filtra por coleção e campos; vale conferir se cobre busca por texto livre nos 19,5 MB do
  projeto — se não cobrir, é incremento do módulo existente, não comando novo.
- O plano da missão tem 18 seções: só o Lote A foi iniciado. **Nada dos lotes B a F foi feito.**

**Próximo passo sugerido:** A4 (memória estruturada por projeto) e B1 (catálogo de capacidades por
intenção, que destrava a criação de jogos por prompt), em coordenação com a sessão Oráculo — sem
abrir frente nova antes de combinar quem faz o quê.

### 01/01/2027 (2) — Limpeza da sobra + Lote B, item B1: catálogo de capacidades

**Decisões do criador:** as seis respostas estão na seção 5 deste documento.

**O que já existia:** os dois `game.ts` do motor são usados (núcleo e Phaser) e a vista de canvas
antiga já tinha saído em 29/12 (`MIGRACAO-PHASER.md`). O "game.ts sem uso" que a ficha P110 citava
**não existe mais**; o que sobrou de verdade eram cinco arquivos sem nenhum importador.

**Apagado (com prova de que ninguém usava):**
- `packages/core/island-base-pack.ts` e `packages/extensions/half-gray-fade.ts` — vazios e marcados
  "pode ser apagado";
- `packages/runtime-phaser/module-view.ts`, `packages/runtime-phaser/scene-effects.ts` e
  `packages/studio/project-view.ts` — telas/ajudantes antigos sem chamada (o `playSceneEffects` foi
  substituído por chamada direta no `sim-view`).
- Documentos que mandavam abrir `studio.html`, `effects.html` e `projects.html` (páginas que não
  existem) passaram a apontar as abas do Studio e `play.html`: ARCHITECTURE, AUTHORING, EFFECTS,
  LIBRARIES, MODULES, STUDIO. Os registros históricos de VALIDATION/PERFORMANCE ficaram como estão.

**Criado (B1):** `packages/core/capabilities.ts` (catálogo + schema Zod, portátil, sem fs/DOM),
`tools/capabilities.ts` (`npm run capabilities`: lista, `find <intenção>`, `show <id>`, filtros
`--domain`/`--state`, `--json`), `docs/CAPABILITIES.md` e `tests/capabilities.test.ts`.
Primeira rodada: **27 capacidades** (22 prontas, 3 parciais, 2 por fazer) em 4 domínios.

**Provas:** `tests/capabilities.test.ts` 7/7 — e o teste acusa de verdade: pegou duas citações
erradas na primeira tentativa (`soils.ts` e `CULTIVATION.md` não existem no motor).
`npx tsc --noEmit` 0 erros. Suíte: **810 testes, 809 passando, 1 falha** em
`tests/lighting.test.ts`, que **não é desta entrega**: a sessão Oráculo está com
`packages/core/lighting.ts` modificado (não commitado) e o teste de cor do pôr do sol dela espera
vermelho mais vivo — fica para ela fechar.

**Antes → depois:** saber se "salvar", "câmera" ou "plantar" existe no motor era ler código e docs;
agora `npm run capabilities -- find "salvar"` responde `save` (pronta, com arquivos, testes e doc),
e o que não existe (combate, projéteis) aparece como "falta", com a nota do que falta.

**Ficou claro (para não repetir):** o catálogo é retrato curado, não lista exaustiva; amplia por
etapa. Marcos continuam da sessão Oráculo e aparecem aqui como `partial`, com a nota para consumir
de lá.

**Próximo passo:** ampliar o catálogo (fabricação, missões, localização, navegação, água) e depois
B2 (ativação real de módulos), depois de combinar com o Oráculo quem fecha o `lighting`.

### 01/01/2027 (3) — B1 ampliado: 27 → 43 capacidades (escolha do criador: opção A)

**Feito:** o criador escolheu ampliar o catálogo antes de partir para B2. Entraram **16 capacidades
novas** (27 → 43) e 5 fichas antigas ganharam o módulo do motor que as atende, cobrindo o que ele
pediu e o resto do que já está pronto e testado:

- **Fabricação:** `production-stations` (parcial) — a obra com gente junta, a interação de receita e
  o armazém são do motor; serraria, moinho, tear e forja, com custos e artes, são do jogo;
  `waste` (pronta) — lixo por conteúdo, lixeira da casa e o que cada saco rende.
- **Missões:** `quests` (parcial) — `quest.start`, `quest.task` e `quest.finish` gravam estado
  (`quest-<id>`, `quest-<id>.<passo>`) e avisam na tela; **não** há painel, contagem automática de
  objetivo nem recompensa embutida. Marcos e conquistas continuam da sessão Oráculo.
- **Localização:** `localization` (parcial) — idioma do projeto (pt-BR/en-GB), tabela de tradução
  dos pacotes de evento com reserva e chave estável de texto; falta virar a interface do jogo.
- **Navegação:** `navigation` (parcial) — `map.transfer` e `scene.transition` rodam no runtime e o
  Studio guarda mapas em pastas sem perder nenhum; falta teste que atravesse dois mapas.
- **Água:** `water` (pronta) — mar, maré, areia molhada, alagamento e cachoeira com som;
  `fishing` (pronta) — margem, lançada, espera, briga e bolsa; `swimming` (por fazer) — só o plano
  existe (`docs/SWIMMING.md`).
- **Ainda do que já estava pronto:** `relationships`, `visitors`, `houses`, `relief`, `animals`,
  `wildlife`, `nature`, `interface` (todas prontas).
- **Módulo ligado em ficha antiga:** `camera`, `lighting`, `particles`, `audio`, `maps`.

**Estado agora:** **43 capacidades — 33 prontas, 7 parciais, 3 por fazer** (fundação 10, gameplay 19,
mundo 10, apresentação 4).

**Provas:** `tests/capabilities.test.ts` **7/7** (o teste confere no disco arquivo, teste, doc, ação
de evento, módulo e dependência citados); `npx tsc --noEmit` **0 erros**. Consultas conferidas à mão:
`find "pescar"` → `fishing` (pronta); `find "serraria"` → `production-stations` (parcial);
`find "traduzir"` → `localization` (parcial).

**O que continua fora, de propósito:** animação de sprites, cutscene, sons de passo e as ferramentas
de autoria — entram quando tiverem teste que sustente o estado `integrada`.

**Próximo passo:** B2 (ativação real de módulos: o jogo carrega só o que usa), e o `lighting` da
sessão Oráculo continua pendente para ela.

### 01/01/2027 (4) — B2: a escolha de módulos vira decisão de execução

**O que estava errado:** a seleção de módulos do projeto era só anotação. `authoring.ts` guardava,
o Studio mostrava, e o runtime ligava tudo do mesmo jeito (`docs/MODULES.md` dizia isso com todas
as letras: "não controla tree-shaking nem início do runtime").

**Feito (três peças pequenas):**

- `packages/core/module-gate.ts` — regra pura (sem fs, sem DOM) do que o jogo liga: obrigatórios
  (`phaser`, `zod`, `core`) sempre; **ferramenta de autoria** (Pillow, OpenCV, Spector) nunca embarca;
  fora de `enabled` fica desligado; `requested` continua pedido; id desconhecido ou repetido é
  recusado. Cada módulo sai com motivo (`obrigatório`, `ferramenta de autoria`, `ligado pelo projeto`,
  `desligado pelo projeto`, `pedido`, `não disponível`).
- `packages/runtime-phaser/module-wiring.ts` — traduz a regra em cinco liga/desliga do runtime:
  `audio`, `lighting`, `particles`, `filters`, `camera`.
- Runtime honra a fiação: `game.ts` tira a fiação de `doc.modules` e a entrega ao `Effects`;
  `effects.ts` barra cada ação do subsistema desligado (áudio, luz/dia-noite, clima/partículas,
  filtro/material); `visuals.ts` não cria o emissor de partículas e não dispara tremor nem flash.
  Sem áudio, o jogo **não baixa** os sons do projeto (`cues` vazio) — ganho de verdade em rede.

**CLI:** `node tools/modules.ts <projeto.freedom.json>` passa a devolver `runtime.on`, `runtime.off`
(com motivo) e `runtime.requested`. Conferido no Tidepaws: 2D, com `pillow/opencv/spector` fora e
`requested` vazio.

**Estado honesto:** B2 fica **em andamento**. O gate "módulo não é inicializado" está cumprido e
testado; o gate "build menor por projeto" **não**: o pacote é o mesmo para todos os projetos (falta
entry separado / chunk condicional). Ganho de hoje: subsistema não criado e sons não baixados.

**Provas:** `tests/module-gate.test.ts` **8/8** (gate, fiação, e um teste que lê a fonte do runtime
para garantir que a fiação não é decoração); `npx tsc --noEmit` 0 erros; `npm run build` verde
(17,8 s; o aviso do Rollup sobre um comentário do Zod já existia); suíte **841/841**.

**Ficha nova no cardápio:** `modules` (fundação, parcial) — 44 capacidades (33 prontas, 8 parciais,
3 por fazer).

**Próximo passo:** B3 (prefabs, variantes e overrides) ou fechar o pacote menor por projeto; o B2
está pronto para uso no que existe.

### 01/01/2027 (5) — B2 no runtime vivo + a conta honesta do pacote (escolha do criador: opção A)

**Primeiro, uma correção de rumo.** Ao caçar o "pacote menor" descobri que **ninguém importa**
`packages/runtime-phaser/game.ts`: o jogo que o jogador abre (`play.html` → `studio/player.ts`) roda
pelo `studio/sim-view.ts`. A trava do B2 (item 4 deste diário) estava, portanto, num view que não é
o vivo — funcionava no teste e não fazia diferença na partida. Corrigido nesta rodada: a trava
agora está no `sim-view`.

**Feito no runtime vivo:**

- **Som** — `setMusicEnabled(wiring.audio)` cala música e música de evento;
  `createGameSfx(wiring.audio)` devolve um som mudo; `ambience.update` e os três `chime` só rodam
  com áudio ligado. Os arquivos de som são buscados na hora de tocar, então **sem áudio nada é
  baixado** — o ganho que interessava.
- **Luz** — com `lighting` desligado a luz do mapa vai a branco e a sombra de nuvem a zero.

**Deixado de fora, com motivo:** `particles` e `filters` no runtime vivo. `studio/particles.ts`
(73,6 KB) mistura partículas com bichos do cenário; desligar "partículas" apagaria passarinho, sapo
e borboleta junto. Antes é preciso separar os dois — pendência declarada no `MODULES.md`.

**A conta do pacote, medida (não estimada):** o renderizador é `1 525 KB` de um chunk de
`3 279 KB` que o jogador baixa; todos os subsistemas opcionais somam ~60 KB de fonte. Ou seja:
**pacote menor por projeto não se resolve por módulo** — resolve-se no entry/renderizador (build
por projeto ou build enxuto do Phaser). Fica como decisão do criador; não vou prometer um ganho de
1–2% como se fosse solução.

**Pergunta aberta ao criador:** apagar `packages/runtime-phaser/game.ts` (~700 linhas sem
importador)? A sessão Oráculo mexeu nele em 01/01, então não apaguei; pela decisão 1 (apaga de vez)
ele é candidato. **Respondida em 01/01 (decisão 1 da lista): apagar de vez — feito, ver entrada
(12).**

**Provas:** `tests/module-gate.test.ts` **9/9** (o novo lê `sim-view.ts`, `game-sfx.ts` e
`game-music.ts` para garantir que a trava não é enfeite); `npx tsc --noEmit` 0 erros.

### 01/01/2027 (6) — Pacote base: renderizador em cache, medidor de peso e a conta do terser

**Escolha do criador:** atacar o pacote base (opção 1).

**Medido antes de mexer:** o renderizador pesa **1 906 KB** (sonda isolada) dentro de um pacote de
3 282 KB que o jogador baixa — 58% do bruto. O resto é o motor (2 303 KB de código-fonte em 209
arquivos; conferido pelo mapa de origem: **zero** arquivo do Estúdio e **zero** do view morto
`runtime-phaser/game.ts` entram no pacote do jogador).

**Feito:**

- `vite.config.mjs`: `manualChunks` separa **renderizador** (Phaser) e **zod** em pedaços próprios.
  O total não cai (3 282 → 3 434 KB brutos), mas o renderizador fica em cache: quando o motor ou o
  jogo mudam, o jogador baixa ~1,4 MB em vez de 3,3 MB (≈ 470 KB gzip a menos por atualização).
- `tools/peso.ts` + `npm run peso`: mede o pacote por pedaço, bruto e em **gzip**, e separa o que é
  do jogo do que é do Estúdio. Tabela registrada em `docs/PERFORMANCE.md` ("Peso do pacote").
- Números que passam a valer: jogador **3 434 KB brutos / 965 KB gzip**; Estúdio 219 KB/79 KB (não
  baixa no jogo); renderizador 55% do bruto e 45% do comprimido.

**Tentado e recusado:** minificador terser baixaria para 3 357 KB / 923 KB gzip (−4%) — mas o build
passou de **44 s para 18 min 19 s**. Recusado com número; `package-lock.json` restaurado (a
instalação/remoção do terser mexia em 118 linhas).

**O que continua sendo a alavanca real** (e não é trabalho de módulo): build por projeto com corte
do que cada jogo não usa; enxugar `core/game.ts` (368 KB, o maior arquivo, item B4); ou trocar/afinar
o renderizador — o Phaser 4 publica só o pacote completo.

**Provas:** `npm run build` verde; `npm run peso` roda e dá a tabela; `tests/module-gate.test.ts` e
`tests/capabilities.test.ts` 16/16.

### 01/01/2027 (7) — B3 feito: prefabs, variantes e ajuste individual; B4 medido e adiado com motivo

**Ordem pedida pelo criador:** a que recomendei (1 pacote base → 2 prefabs → 3 parar no pacote). O
pacote base foi feito no registro (6). Aqui veio o B3; o B4 (separar `core/game.ts`) foi **medido
antes de começar** e adiado com motivo, não por preguiça: o arquivo tem **5 206 linhas e 471
métodos numa única classe**, e o próprio plano (linha 4 da seção 3) proíbe refatoração massiva
("separar por responsabilidade em passos testados, sem refatoração massiva"). Sem navegador para
conferir o jogo depois, mexer em 471 métodos de uma vez é trocar risco por vaidade.

**B3 entregue:**

- `packages/core/prefabs.ts` — prefab é uma definição escrita uma vez, com variantes nomeadas e
  ajuste por peça. A ordem é sempre **base → variante → ajuste individual** (o de fora ganha);
  `resolvePrefab` devolve a definição e o rastro do que entrou (`applied`); `withOverride` faz uma
  peça especial sem criar outro prefab e sem mexer no original; `prefabProblems` acusa id repetido,
  variante repetida e **ajuste em campo que a base não tem** (o erro de digitação clássico).
- `tools/prefabs.ts` + `npm run prefabs` — `list`, `show <id>`, `resolve <id> [--variant v]
  [--set campo=valor]`, `kind <tipo>`; sai com 0/2/3 como as outras CLIs.
- `examples/demo/prefabs.json` (cadeira com palha/tronco, lampeão frio, galinha dourada),
  `docs/PREFABS.md` e ficha nova no cardápio (`prefabs`, fundação, pronta).

**Gate do B3 conferido:** o teste compara o resultado de `resolvePrefab(cadeira,'palha')` com a
definição escrita à mão e exige que sejam iguais — é a prova de "usa prefab sem duplicar código"; o
ajuste individual ganhando da variante é outro teste.

**Limite declarado:** prefab é **merge de dados** (não cria comportamento, não soma listas) e ainda
não tem tela no Studio.

**Arrumado de passagem:** o `package.json` no HEAD estava com `terser` em devDependencies (o estado
intermediário do teste que recusei foi capturado por um `git add -A` da outra sessão) e com a linha
`peso` duplicada. Removidos os dois; `package-lock.json` atualizado (`npm install --package-lock-only`,
−118 linhas) para o `npm ci` não quebrar.

**Provas:** `tests/prefabs.test.ts` **9/9**; `npm run prefabs -- examples/demo/prefabs.json list`
mostra 3 prefabs e 0 problemas; `npx tsc --noEmit` 0 erros; suíte completa verde.

**Próximo passo honesto:** o B4 precisa de sessão própria e de **um passo por vez** (ex.: tirar os
27 métodos `dev*` — ~270 linhas no fim da classe — para `core/game-dev.ts` e manter a suíte verde),
com alguém conferindo o jogo no navegador. O pacote fica como está: **965 KB comprimidos**, abaixo
de 1 MB.

### 01/01/2027 (8) — B4, primeiro passo: as ferramentas de DEV saíram de dentro da classe

**O que mudou:** o bloco de modo DEV de `core/game.ts` (27 métodos, 273 linhas: preencher item e
moeda, marcos, primeiros passos, visitante, garrafa, obra pronta, lavoura crescida, moradores,
diagnóstico) foi para **`packages/core/game-dev.ts`**, em funções que recebem o jogo
(`devSetHour(game, hour)`). Na classe ficaram **29 portas de uma linha cada** — a mesma assinatura de
antes, chamando a implementação. Quem chama (`dev.SetHour`, agente, Studio) não percebe nada.

**Números:** `core/game.ts` **5 206 → 4 969 linhas** (−237); bloco de 273 linhas virou 30; arquivo
novo com 289 linhas. Comportamento igual — os testes de DEV passam sem alteração.

**Por que assim (e não mais rápido):** 471 métodos numa classe não se separam de uma vez sem trocar
risco por vaidade (o plano proíbe refatoração massiva). Este é o passo do tamanho certo para
repetir: um bloco coeso por vez, tipos e suíte verdes em cada volta.

**Como o tipo foi mantido honesto:** o corpo das funções recebe `g: DevHost` (o próprio `Game`), o
que é declarado no topo do arquivo: são ferramentas de sessão que alcançam estado interno de
propósito. As portas da classe continuam tipadas (`Partial<DevOverrides>`, `Side`,
`'pedido'|'presente'|'conversa'`…), então quem chama continua sendo conferido pelo TypeScript.

**Provas:** `npx tsc --noEmit` sem erro nos arquivos desta frente (sobra 1 erro de
`packages/studio/sim-view.ts:2850`, da outra sessão, que está com o arquivo aberto). Suíte:
**874 testes, 870 passando**; as 4 falhas são todas de `tests/scene-cli.test.ts`, arquivo novo da
outra sessão que testa um comando `freedom scene` que ela ainda não ligou na CLI — nada a ver com
esta frente.

**Próximo passo:** repetir o tamanho deste passo noutro bloco coeso de `game.ts` (candidatos: o
lixo/reciclagem, ~170 linhas, ou o sistema de tarefas) — sempre com tipos e suíte verdes.

### 01/01/2027 (9) — B4, segundo passo: lixo e reciclagem saíram da classe

**Feito (escolha do criador: seguir com a próxima volta):** o bloco de **lixo e reciclagem** — 12
métodos, 170 linhas (saco que enche, lixeira da casa e da rua, detrito da tempestade, entrega no
centro de reciclagem, o que cada saco rende, a tela e a ação de reciclar) — foi para
**`packages/core/game-waste.ts`**. Na classe ficaram 12 portas de uma linha, com as mesmas
assinaturas privadas/públicas de antes.

**Números:** `core/game.ts` **4 969 → 4 813 linhas**; bloco de 170 virou 13. Desde o começo do B4:
**5 206 → 4 813** (−393 linhas, −7,5%).

**Detalhe técnico que valeu a pena:** a regra de reciclagem usa `TICK_MS` (o relógio de um passo do
jogo), que mora em `game.ts`. O arquivo novo importa de lá — um import circular, que funciona porque
o valor só é lido dentro das funções, nunca no carregamento. Tipos e suíte confirmaram.

**Provas:** `npx tsc --noEmit` sem erro nos meus arquivos (segue só o erro de
`packages/studio/sim-view.ts:2850`, da outra sessão). Suíte **876 testes, 872 passando**; as mesmas
4 falhas de `tests/scene-cli.test.ts` (comando `freedom scene` que a outra sessão ainda não ligou).
Os testes de lixo/reciclagem passam sem alteração.

**Próximo candidato (mesmo tamanho):** o bloco de tarefas dos moradores (`taskTick`, `addTask`,
`nextStep`, `takeBreak`…), ~150 linhas — ou os marcos, que são da frente Oráculo (melhor combinar
antes).

### 01/01/2027 — P140, etapa 1 e 2: cena de teste isolada montável por intenção

**O que existe agora:** um descritor pequeno e versionado descreve um pedaço de mundo (mapa, chão,
água, construções, cenário, objetos, gente, luz, oclusores, hora, semente, turnos e onde
fotografar). `freedom scene plan` faz o dry-run; `scene build` grava o recorte em
`.local/scene-tests/<cena>/`; `scene run` abre a cena no Agent (Chromium isolado,
`--deterministic`), dá os turnos, inspeciona, fotografa, fecha e **descarta**; `scene list` e
`scene discard` cuidam do resto. Detalhe e pendências: `docs/TEST_SCENE.md`.

**Reaproveitado, nada duplicado:** `editScene` (scene-editor) para as operações pontuais,
`validateProject`/`validateWorkspace` para a validação, o Agent inteiro (`agent start/step/inspect/
screenshot/stop` chamados pelo próprio `run`), o `play.html` e o runtime Phaser. O descritor
referencia o catálogo do projeto (construções, pacotes, tipos de objeto, modelos) em vez de copiar
arte: o recorte da ilha custa o mesmo arquivo do jogo, sem duplicar nada.

**Isolamento, provado:** o hash do projeto de origem é conferido antes e depois
(`sourceUntouched`); o save do jogador não é tocado (sessão em memória do Agent); a pasta do
recorte é apagada no fim. Regra nova, genérica e pequena: `settings.testScene` faz o perfil de
progressão **não** colar no recorte as peças iniciais do mapa de origem (`starterProps`), que
cairiam fora do mapa — sem isso o jogo recusava a cena; no jogo de verdade a regra continua igual
e um teste cobra os dois lados.

**Provas:** `tests/test-scene.test.ts` **6/6**, `tests/scene-cli.test.ts` **5/5**,
`tests/capabilities.test.ts` + `tests/engine-boundary.test.ts` **9/9**, `npx tsc --noEmit` sem erro
nos arquivos desta entrega. Rodado de verdade: no fixture demo, `scene run` abriu, deu 40 turnos,
parou na hora pedida (17,50), fotografou e descartou; no projeto real da ilha, a cena
`iluminacao-casa` montou (casa, Mira, lampião, hora 16,5), abriu, deu 240 turnos, tirou as duas
fotos e descartou, com o projeto de origem intacto.

### 01/01/2027 (10) — B4, terceiro passo: as tarefas dos moradores saíram da classe

**O que mudou:** o bloco de **tarefas e pausas** — 22 métodos, 203 linhas: a lista do que cada
morador tem de fazer (para as telas), a fila que aceita ou recusa nova tarefa, o passo a passo de
cada tarefa (colher em área, colher ao redor, cozinhar/construir passo a passo, pescar, andar), a
mochila que enche e a ida ao armazém, a pausa pedida pelo jogador, o descanso (`takeBreak`,
`endBreak`), a hora de dormir e o laço que faz tudo andar a cada instante (`taskTick`) — foi para
**`packages/core/game-tasks.ts`**. Na classe ficaram 22 portas de uma linha, com as mesmas
assinaturas de antes (o `get taskSlots` ficou onde estava, porque é só uma constante).

**Números:** `core/game.ts` **4 813 → 4 635 linhas** nesta volta; o bloco de 203 virou 25 (22
portas + o `get taskSlots` + 2 comentários). Desde o começo do B4: **5 206 → 4 635** (−571 linhas,
−11,0%).

**O que aprendi no caminho (vale para as próximas voltas):** como o corpo das funções recebe `g`
sem tipo (para alcançar o estado interno da classe), as funções-seta que leem listas do jogo
perdem o tipo sozinhas e o `tsc` acusa 37 parâmetros sem tipo. A correção é anotar esses
parâmetros (`(o:any)=>`, ou `Object.entries<any>(g.duties)`), não afrouxar o `strict`. Um import
de `LOW`/`PECKISH` sobrou em `game.ts` e foi removido junto — sinal de que o corte levou o bloco
inteiro.

**Provas:** `npx tsc --noEmit` **0 erros**; suíte completa **876 testes, 876 passando, 0 falhas**
(as 4 falhas do `scene-cli` sumiram quando o comando `scene` foi religado na CLI). Comportamento
igual: os testes de fila de tarefas, pausa, descanso, coleta e reciclagem passam sem uma linha
alterada.

**Próximo passo:** repetir a dose noutro bloco coeso (candidato natural: marcos e conquistas — mas
essa é a frente Oráculo, combinar antes), ou virar para o **lote C** (template de gênero jogável),
que é o que transforma o alicerce em algo que se vê como jogo.

**O que ainda falta (declarado em `docs/TEST_SCENE.md`):** móveis e itens da partida (save
descartável), clima e estação, câmera e seleção no descritor, asserções explícitas de
passou/falhou, teste sem renderização pela cena, e todo o P138 (relógio autoritativo multi-mapa,
mapa inativo evoluindo, viagem e catch-up). No modo de teste o relógio não anda por `step`, então
cada hora pedida abre a cena já naquela hora — dito no relatório.

### 01/01/2027 (11) — Lote C, item C1: o primeiro template de gênero jogável (Colônia)

**O que existe agora:** `packages/core/genres.ts` — um **jogo inteiro de um gênero, em dados
puros** —, `npm run genre` (`list`, `show <id>`, `new <id> "<título>" [--out arquivo]`) e
`docs/TEMPLATES.md`. O primeiro gênero é a **Colônia**: mapa 20×12 (grama, caminho de terra e uma
lagoa que não se pisa), um jogador, dois moradores que passeiam, três moitas de erva, duas rochas,
fogueira e bancada; dois atributos (energia e comida), três itens (erva, pedra, cesta) e uma moeda.

**O laço, jogável de verdade:** colher erva na moita, mastigar para matar a fome, quebrar pedra,
descansar na fogueira, ferver chá (2 ervas), fazer cesta na bancada (3 ervas + 1 pedra — vai para
o estoque da colônia) e dar ordens aos moradores. O motor cuida sozinho do cansaço (o morador vai
à fogueira) e da fome (o morador colhe e come da própria bolsa) porque o template virou as regras
de `needs`.

**O que aprendi montando (e ficou escrito no doc):** com fome e sono ligados, `rules.autonomy` é
ignorada para energia e comida — quem resolve é `needs.rest` e a coleta de alimento; o `gives` de
uma receita com ingredientes vai para o estoque compartilhado, não para a bolsa. O template segue
o que o motor realmente faz, não o que se gostaria que fizesse.

**Provas:** `tests/genre-templates.test.ts` **7/7** (template válido e ida-e-volta em JSON; jogador
colhe e a erva entra na bolsa; morador cumpre ordem de colher e de quebrar pedra; com sono descansa
sozinha; com fome colhe e come sozinha; bancada faz a cesta e ela vai para o estoque; dois turnos
iguais dão o mesmo save). `freedom project validate` no arquivo gerado: **projeto válido**.
`npm run genre -- list|show colonia` responde. `npx tsc --noEmit` sem erro.

**Próximo passo (gate do C1):** o segundo gênero só começa depois deste estar verde — candidatos
naturais: puzzle de aventura (baú, chave, evento de vitória, sem fome nem ordens) e fazenda de
venda (plantio, estoque e loja com moedas entrando). Depois: C2 (especificação de jogo em schema),
C3 (prompt → protótipo) e C4 (identidade visual e checagem de assets).

### 01/01/2027 (12) — Decisão 1 do criador cumprida: o runtime antigo foi apagado

**Feito:** `packages/runtime-phaser/game.ts` **apagado** (~700 linhas). Antes de apagar, conferência
de referências: nenhum arquivo o importava; só era citado em **dois testes que leem a fonte**
(`module-gate.test.ts`, `platforms.test.ts`), numa **ficha do catálogo** (`navigation`) e em quatro
docs.

**O que mudou em cada lugar (sem esconder nada):**

- `tests/module-gate.test.ts`: o teste que lia o arquivo antigo passou a cobrar só o que continua
  vivo (`effects.ts` e `visuals.ts` barrando o subsistema desligado); o runtime vivo (`sim-view.ts`)
  já tinha teste próprio ao lado.
- `tests/platforms.test.ts`: saiu a cobrança sobre o arquivo apagado. **Fica dito:** os botões de
  toque do celular só existiam ali; no `play.html` (o jogo que o jogador abre) **ainda não há toque
  no celular** — pendência nova, declarada, do lote F.
- `packages/core/capabilities.ts`: a ficha `navigation` agora aponta para `core/game.ts` em vez do
  arquivo morto.
- `docs/MODULES.md`, `docs/PERFORMANCE.md` e `docs/VALIDATION.md`: texto corrigido para dizer o que
  existe hoje.

**Por que vale:** um arquivo de 700 linhas sem uso é isca — a primeira trava de módulos (B2) foi
escrita nele e não valia nada na partida. Sem ele, só existe um runtime, e é o que o jogador abre.

**Provas:** `npx tsc --noEmit` **0 erros**; suíte completa **883 testes, 883 passando, 0 falhas**;
`npm run capabilities` (47 capacidades: 34 prontas, 10 parciais, 3 por fazer) sem citar arquivo
inexistente — o teste do catálogo cobra isso.

### 01/01/2027 (13) — Lote C: segundo gênero pronto, a Aventura (escolha do criador: opção 1)

**Feito:** o gênero **`aventura`** em `packages/core/genres.ts` (`aventuraRules()` e o construtor
`aventura`), escolhido pelo criador entre puzzle e fazenda. Gruta de **duas câmaras** cercadas de
parede, sem caminho entre elas: na primeira ficam você e o Guia; na segunda, o tesouro. O bilhete
aponta onde está a chave; a chave abre o portão; o portão leva à câmara fechada.

**O que o gênero prova (é diferente da Colônia):** nada de fome, sono, moedas ou ordens
(`attributes` vazio, sem `needs`) — só objetos, exigência de item e efeito ao terminar: `effectId`
no objeto chama uma receita do projeto (`bilhete`, `vitoria`, `fim`). A passagem usa `move.teleport`
na receita da vitória: é o jeito simples de "abrir caminho" sem mexer no mapa em tempo de jogo.

**Duas coisas medidas na prática (e escritas no doc):** `removes` só apaga objeto de cenário marcado
(`tag-`), não baú comum — então o "abrir uma vez só" usa `cooldown` longo, como o baú do template
RPG do Studio; e a receita de um `effectId` roda **na tela** (`sim-view`), então o teste cobra o
evento `action.effect` e põe o jogador na câmara à mão para abrir o baú do tesouro.

**Perda e refação (contado para não parecer mágica):** esta entrega foi feita, teve os testes verdes
e depois **desapareceu** do ramo do motor — uma operação da outra sessão no ramo deixou os arquivos
no estado anterior (código, testes e docs da Aventura sumiram; só a ficha do jogo sobrou). Refiz
tudo igual e **commitei na hora** (`85d2f54`, 2 arquivos), antes de mexer nos documentos. Obras
assim: commitar assim que o teste fica verde, não no fim da rodada.

**Provas:** `tests/genre-templates.test.ts` **9/9** (7 da Colônia + 2 da Aventura: template válido
com a receita de vitória levando à câmara; e o jogo inteiro — portão recusa sem a chave, bilhete
aparece, chave entra na bolsa, portão abre e gasta a chave, tesouro entra na bolsa). `npm run genre
-- show aventura` responde; `npx tsc --noEmit` 0 erros.

**Próximo passo:** o terceiro gênero (fazenda de venda: plantio, estoque e loja com moedas
entrando) fecha o C1; depois C2 (especificação de jogo em schema), C3 (prompt → protótipo) e C4
(identidade visual e checagem de assets).

### 01/01/2027 (14) — Lote C, item C2: a ficha de jogo (especificação em schema)

**Escolha do criador:** deixar o terceiro gênero (fazenda) para depois e fazer o C2 agora.

**Feito:** `packages/core/game-spec.ts` — a **ficha de jogo**, um JSON curto em cinco seções (`map`,
`items`, `people`, `things`, `life`) mais `name`/`genre`/`about`. Ela é aceita por um schema Zod
estrito (campo desconhecido é erro **com o nome do campo**) e vira um projeto inteiro por
`specWorkspace`, que passa pelo mesmo validador do Studio e da CLI. Comando: `npm run spec --
schema | example [--out ficha.json] | check <ficha.json> | build <ficha.json> [--out jogo.freedom.json]`.

**A regra de ouro (é o que evita dois motores de jogo):** a ficha não monta um projeto do zero —
parte de um gênero pronto (`genre`) ou de um mapa limpo de grama, e **troca só o que declara**.
O que ela não declara fica como estava no gênero. E o jogador/moradores **herdam os ids do gênero**
quando cabem, então a vitória da gruta continua apontando para o seu personagem renomeado.

**O que uma ação declara:** nome, trabalho, o que entrega (`gives`), o que exige e gasta (`needs`),
a frase do fim (`says`, que virou receita de conversa) e se abre uma vez só (`once`).

**Provado com jogo de verdade:** ficha do zero (chave no baú → portão que exige a chave → tesouro):
sem a chave o portão recusa, com a chave abre e gasta a chave, e o tesouro entra na bolsa. E o
`life` desligando fome/sono: 600 turnos depois a comida continua em 700 e o cansaço em 800, enquanto
na mesma colônia com fome ligada a comida cai.

**Limites ditos no doc:** `icon` de item é obrigatório (o motor não inventa desenho); a ficha não
cria receitas de fabricação nem efeitos de atributo nesta versão; trocar o mapa limpa o que estava
nele.

**Provas:** `tests/game-spec.test.ts` **6/6**; `npx tsc --noEmit` 0 erros; catálogo com 48
capacidades (35 prontas) e `docs/SPEC.md` com tabela de erros e exemplo inteiro.

**Próximo passo:** C3 (roteiro prompt → protótipo: uma tarefa de benchmark que, partindo só de um
pedido em português, chega num protótipo jogável, já usando a ficha como etapa do meio) — e o
terceiro gênero (fazenda de venda) quando o criador quiser.

### 01/01/2027 (15) — B2: a trava de partículas no runtime vivo (os bichos ficam)

**A pendência que estava declarada:** `particles` e `filters` ainda não tinham trava no jogo de
verdade, porque `studio/particles.ts` desenhava partículas e **bichos do cenário** no mesmo passe
(desligar apagaria passarinho, sapo e borboleta junto).

**Feito:**

- `createParticles(enabled = true)` — o mesmo padrão do som (`createGameSfx(wiring.audio)`). Com o
  módulo desligado, `thud`, `burst` e `confetti` não nascem e o desenho **para antes** das camadas de
  partícula/clima (água, folhas, pétalas, fogo, fumaça, poeira, pegadas, poças, brilhos).
- **Os bichos foram separados**: o bloco da natureza (formigas, abelhas, formigueiros, ninhos) subiu
  para **antes** da trava; a vida selvagem e os animais da fazenda já eram desenhados antes dela.
  Resultado: sem partículas, o sapo continua no cenário.
- `sim-view.ts` passa a fiação (`createParticles(wiring.particles)`); a tela de título recebe
  `modules` e desliga camada ambiente, chuva, estrelas cadentes, arco-íris e vaga-lumes.
- **Filtros** — conferido: o jogo **não aplica** filtro de câmera (os efeitos rodam por
  `previewPort`, que anota; a única câmera filtrada é a prévia do Studio, onde a trava já existe).
  Não há o que desligar no jogo; registrado como fato, não como promessa.

**Provas:** `tests/particles-gate.test.ts` **5/5** (sem partículas, zero pegadas; com partículas, a
trilha aparece; **sem partículas o sapo continua**; provas de fonte do jogo e do título). Suíte
inteira **933/933**, `npx tsc --noEmit` 0 erros, `npm run build` verde.

**Ajuste em testes existentes:** dois asserts de fonte do `tests/title-screen.test.ts` mudaram
porque a chamada do título ganhou a fiação (`createParticles(fx)`, `mountTitle(..., modules:...)`).

**Próximo passo:** fechar o B2 com o **pacote menor** (decisão do criador: mexe no
entry/renderizador, não nos módulos) ou voltar ao C3 (roteiro prompt → protótipo).

### 01/01/2027 (16) — Lote B fechado: Phaser já minificado no pacote e mais dois blocos fora de `game.ts`

**B2, a parte do pacote.** O renderizador era minificado pelo esbuild a partir do ESM cru do
Phaser (9,3 MB) e ficava com **1 906 KB**. O Phaser publica também `dist/phaser.esm.min.js`
(1 525 KB) — **os mesmos 47 exports**, conferido um a um —, mas o `exports` do pacote não expõe
esse arquivo, então o Vite não o achava. `vite.config.mjs` passou a apontar `phaser` para ele por
caminho de arquivo:

| | Antes | Agora |
|---|---:|---:|
| Renderizador (bruto / gzip) | 1 906 / 431 KB | **1 527 / 418 KB** |
| Total do jogador (bruto / gzip) | 3 433 / 965 KB | **3 078 / 960 KB** |

Ganho pequeno no comprimido (o gzip já comprimia a repetição), grande no bruto (~380 KB que o
navegador analisa e guarda em memória). Prova: `tests/bundle.test.ts`. Números e conta em
`docs/PERFORMANCE.md`.

**O corte por projeto (um jogo sem pesca baixar menos), medido antes de prometer:** o pacote tem
212 fontes (2 411 KB); as opcionais pesam pouco — pesca inteira 13,5 KB de fonte, áudio inteiro
25,5 KB. O peso grande é `core/game.ts` (341 KB) e o renderizador (1 527 KB). Fica como **decisão**
(criador): exige build por projeto e o núcleo separado (B4) — não é trabalho de módulo. (O que o
**corte fino por jogo** faria com a pasta exportada, item por item e com os tamanhos do jogo da ilha:
`docs/EXPORT.md`.)

**B4, quarto e quinto passos:**

- `packages/core/game-farm.ts` — animais da fazenda: espécies, criação/remoção, lugar livre,
  coleta do produto, portões como parede e o passo de cada bicho (2 métodos públicos e 4 privados
  viraram 9 portas de uma linha na classe).
- `packages/core/game-fishing.ts` — pesca: peixes do dia, cardumes raros da hora, mandar pescar e
  achar a margem alcançável (3 públicas e 2 privadas viraram 5 portas).
- `core/game.ts` **4 768 → 4 658 linhas** (−110). Desde o começo do B4: 5 206 → 4 658 (−548).
- Comportamento igual: `npx tsc --noEmit` 0 erros, suíte **939/939**, `npm run build` verde.

**Estado do Lote B:** B1 **feito (v1)** — 48 capacidades (35 prontas, 10 parciais, 3 por fazer);
B2 **feito** — som, luz e partículas no runtime vivo, filtros conferidos (não há filtro no jogo), e
o pacote do jogador em 3 078 KB / 960 KB gzip, com o corte por projeto registrado como decisão;
B3 **feito**; B4 **em andamento** — 5 blocos fora (`game-dev`, `game-waste`, `game-tasks`,
`game-farm`, `game-fishing`), o arquivo de regras continua encolhendo em passos verificados.

**Próximo passo:** Lote C — C3 (roteiro prompt → protótipo, 17 passos, com benchmark em português e
inglês) e C4 (manifesto de identidade visual e checagem de assets).

### 01/01/2027 (17) — Lote C, item C3: do pedido ao protótipo em 17 passos (português e inglês)

**Feito:** `packages/core/prompt-game.ts` — `prototypeFromPrompt(texto)` lê um pedido em português ou
inglês e devolve o **jogo jogável** com os **17 passos medidos**; `npm run prompt -- "<pedido>"
[--out jogo.freedom.json] [--json]` (`tools/prompt.ts`) imprime os passos e grava o projeto.

**Sem modelo de linguagem:** o pedido é lido por um vocabulário pequeno (conceitos: chave, portão,
tesouro, baú, colônia, aventura, gruta, ilha; palavras de molde com peso — forte 2, fraca 1, mínimo
2 para escolher; regras de vida ditas: sem fome / sem sono / sem vontade). O que o pedido cita e o
motor não faz vira **lacuna** no relatório (combate, 3d, multijogador, corrida).

**O que o pipeline faz, sem segunda arquitetura:** usa o molde de gênero (C1) e a ficha de jogo
(C2). Com molde, a ficha só declara nome, frase e vida — o mapa, a gente, as coisas e as receitas
vêm do molde (declarar `things` trocaria o mapa de coisas inteiro; regra do C2). Sem molde, o mapa
nasce limpo e a ficha declara o mínimo: `Você` e, se o pedido citar, a corrente
chave → baú da chave → portão que a exige → baú do tesouro (ou um baú que dá um prêmio). Interface e
arte são as do motor: dois passos voltam como **reaproveitado** (`reused`).

**Os 17 passos:** pedido · intenção · capacidades · lacunas · módulos · molde · ficha ·
ficha conferida · mapa · pessoas · coisas · eventos · interface · arte · simulação (60 turnos de
verdade) · validação (validador único) · relatório. Cada um com status e milissegundos.

**Benchmark:** `freedom benchmark` ganhou `promptToPrototype` e `promptToPrototypeEn` — tempo até o
protótipo jogável, um pedido em cada idioma, saída compacta (`promptBrief`, ~0,8 KB). Medido nesta
máquina com `--repeat 3`: **19,1 ms** (PT) e **11,6 ms** (EN). Nada é gravado; é a mesma medida das
outras tarefas do benchmark (mediana de ms, bytes e tokens estimados — não é fatura de LLM).

**Limites declarados em `docs/PROMPT-GAME.md`:** vocabulário pequeno de propósito (fora dele vira
lacuna ou mínimo); tamanho de mapa citado não muda o molde; o protótipo é o começo, não o jogo
acabado; determinístico e sem tocar em disco sem `--out`.

**Provas:** `tests/prompt-game.test.ts` **8/8** (os 17 passos na ordem; PT e EN dão o mesmo jogo; o
protótipo valida e a chave abre o portão; o baú do prêmio entrega o prêmio; regras de vida; lacunas;
molde pelas palavras; CLI grava arquivo que passa no validador). `npx tsc --noEmit` 0 erros.

**Próximo passo:** C4 (manifesto de identidade visual e checagem de assets: duplicado, não usado,
referência quebrada) — ou o terceiro gênero (fazenda de venda), que fecha o C1.

### 01/01/2027 (18) — Lote C, item C4: manifesto de identidade visual e checagem de assets

**Feito:** duas peças pequenas e puras no núcleo, e uma CLI:

- `packages/core/visual-identity.ts` — **manifesto de identidade visual por jogo**: `style`
  (pixel/smooth), `tileSize`, `palette`, `icons` (emoji/kit/sprites), `name` e `notes`. O projeto
  declara em `settings.identity` (campo opcional novo no schema do projeto — projeto sem ele continua
  válido); sem declaração, o manifesto é **derivado** dos dados (peça da cena, pixelArt, ícones emoji).
  `identityProblems` só aponta onde o projeto **sai do próprio manifesto** (ex.: manifesto diz pixel e
  o projeto está com pixelArt:false; tileSize diferente da cena) — não julga gosto.
- `packages/core/asset-audit.ts` — **checagem de assets**: `broken` (peça/material falando de imagem
  que não existe; mapa pondo peça de pacote ou peça que não existe; material pintado que não existe),
  `duplicates` (mesma imagem guardada em dois lugares — no pacote ou entre pacotes; itens com a mesma
  imagem; duas peças com o mesmo recorte) e `unused` (imagem sem peça nem material; peça que não está
  posta em mapa nenhum **e** não é citada em receita/ajuste/economia/personagem/HUD). `ok` = sem
  referência quebrada.
- `tools/assets.ts` + `npm run assets -- identity | audit | catalogue <projeto> [--json]` (sai 1
  quando há referência quebrada, 2 uso errado, 3 arquivo inválido).

**Medido numa partida de verdade:** o projeto da ilha (19,5 MB, 28 pacotes) → 270 imagens, 495 peças,
12 materiais, 618 itens, 3 mapas; **0 referências quebradas**, **27 imagens duplicadas** (ex.:
`ilha:pomar-maca` repetida em `cultivo-inicial`) e **272 sem uso** (1 imagem + 271 peças fora dos
mapas, já descontadas as 129 citadas em receitas/ajustes). Tempo ~40 ms na checagem estrutural e
~1,5 s com a varredura de menções (o texto de receitas/economia do jogo inteiro).

**Limites declarados em `docs/ASSETS-ID.md`:** só olha dados do projeto (imagem em disco — um logo em
`logo/…` — e arte que só nasce por regra do motor ficam fora; a peça sem lugar diz "se só nasce por
regra do motor, ignore"); sem tela no Studio nesta versão.

**Provas:** `tests/assets.test.ts` **6/6** (manifesto derivado e declarado com conflito; duplicado,
sem uso e quebrado; peça citada em receita não é sem uso; jogo limpo passa limpo; CLI com os códigos
de saída). `npx tsc --noEmit` 0 erros; suíte inteira verde; capacidade `visual-identity` no catálogo
(agora 50 capacidades, 37 prontas).

**Próximo passo:** o terceiro gênero (fazenda de venda), que fecha o C1 — ou o Lote D (ferramentas de
autoria: lógica visual, animação/estados, cutscene, interface responsiva, economia e missões em tela,
localização).

### 01/01/2027 (19) — P138 fases 1 a 5: o mapa que ninguém olha continua vivo (e a cena de dois mapas prova)

**O que existe agora:** um relógio só para todos os mapas e um simulado por mapa; cada mapa guarda a
hora do seu último turno no save (`lastTicks`, save antigo abre sem dívida). A cada turno de jogo, o
mapa na tela anda o turno dele e até **8 mapas inativos** (`IDLE_SIMS_PER_TICK`) dão um turno
discreto do simulado deles — as mesmas necessidades, ordens e produção, sem desenho e sem os
tratadores do jogo (`idleSims`); o que sobrou fica devendo na marca e é pago ao chegar
(`payCatchUp`, 4 turnos extras por turno, teto 600). A viagem (`travelTo`) aceita um **manifesto**:
passageiros (moradores que estão no mapa deixado, com a mochila inteira, e que ficam com o jogador
até a rotina deles mudar) e carga (itens saindo do armazém para a mochila, tudo ou nada, sem dobrar
nada). A inspeção ganhou a seção `maps`. E o descritor de cena ganhou `second`: um segundo recorte,
com passagem livre nos dois sentidos, mais a conferência `map-advanced { map, min }` — rodando, a
cena passa pelo segundo mapa, volta e deixa ele andando sozinho; o relatório traz uma linha por
mapa, com e sem tela. Detalhe e limites: `docs/MULTIMAP.md` e `docs/TEST_SCENE.md`.

**Provas:** `tests/multimap.test.ts` (13 testes: relógio único, marca por mapa, mapa inativo andando
60 turnos, fome igual à do mapa olhado com tolerância zero, trabalho rendendo e nada inventado sem
recurso, 30 turnos de jogo = 30 do inativo, custo medido 0,09–0,35 ms/turno com 2/9/13 mapas,
passageiro com mochila, recusas que não movem nada, carga sem dobrar, mochila cheia, save no meio com
`riding`, inspeção sem construir mapa), `tests/test-scene.test.ts` e `tests/scene-headless.test.ts`
(dois mapas: montagem com passagem livre, recusas no plano, o segundo mapa andando ≥30 turnos com o
primeiro na tela, `null`+motivo quando não dá para medir, e replay: mesma semente, mesmos turnos e
mesma gente nos dois mapas). Cena da ilha `dois-mapas.scene.json` rodou com e sem tela (os dois mapas
no turno 60). Suíte **959 testes, 959 passando**; `npx tsc --noEmit` 0 erros; capacidade nova
`multi-map` no catálogo (`state:'partial'`).

**Falta (fase 6 e depois):** viagem com **tempo** (estado "transitando"), veículo como abrigo, mapas
de instância; a rotina que muda de mapa, a natureza viva e o pomar seguem só no mapa olhado; os
eventos dos turnos de um mapa inativo não passam pelos tratadores do `Game`.

### 01/01/2027 (20) — Lote D, item D1: o editor de eventos igualado na linha de comando

**Antes de começar o D, a lista dos adiados foi registrada** (§5, item 7): o terceiro gênero
(fazenda de venda, que fecha o C1) e o corte do pacote por projeto (aberto no B2) — para não se
perderem. O Lote D ganhou tabela com D1–D7 e gate em cada linha.

**Feito:** `tools/events.ts` + `npm run events -- ...` com **as mesmas operações** do editor de
eventos do Studio, em cima das mesmas funções puras (`core/event-editor.ts`, que ganhou
`newRecipe` e `removeStep`):

- **consultar:** `actions [filtro]` (os 77 comandos, filtro sem acento), `action <id>` (campos e
  obrigatórios), `list <ws>`, `show <ws> <id>`, `check <ws>` (valida todos; sai 1 se algum falha).
- **alterar (ensaio por padrão; só `--apply` grava, e o workspace passa pelo validador antes):**
  `add <ws> <id>`, `rename <ws> <de> <para>`, `remove <ws> <id>`, `link <ws> <alvo> <id>` (pessoa,
  objeto, região ou `mapa:<id>`), `step add|move|remove <ws> <id> ...`.
- **cuidados que o editor já tinha e a CLI repete:** o passo novo nasce válido pelo schema do
  comando (`newStep`); `rename` leva as referências entre eventos **e** as ligações do projeto;
  `remove` recusa se outro evento chama o apagado e **desfaz** as ligações do projeto; a leitura
  não julga (mostra o que está lá, mesmo torto) — só `--apply` valida.
- Códigos: 0 feito, 1 `check` com problema, 2 uso errado, 3 arquivo/workspace inválido.

**Limites ditos em `docs/EVENTS-CLI.md`:** cobre a lógica (passos, ordem, ligações, chamadas); os
**valores** dos campos ainda se editam pelo JSON ou `freedom edit`; sem tela nova no Studio.

**Provas:** `tests/events-cli.test.ts` **5/5** (catálogo e detalhe; evento novo com ensaio e
`--apply`; acrescentar/mover/remover passo e `check`; ligar/renomear/apagar levando e desfazendo
ligação; `check` acusando evento quebrado). `npx tsc --noEmit` 0 erros; suíte inteira verde;
capacidade `event-editor` no catálogo (52 capacidades, 38 prontas).

**Próximo passo do D:** D2 (animação e transições de estado) — depois D3 (cutscene com timeline),
D4 (interface responsiva), D5 (economia em tela), D6 (missões em tela) e D7 (localização).

### 01/01/2027 (21) — Lote D, item D2: o personagem anda e para sem trocar de quadro no pulo

**O defeito que o gate apontava:** um ciclo de caminhada como `[0, 1, 2, 1]` tem 0 e 2 como passadas
e 1 como pé no chão (aparece duas vezes). O motor usava **o primeiro quadro do clipe** como pose
parada: quem ficava sem clipe parado, e o próprio export do Estúdio de sprites que cria o parado a
partir da caminhada, apareciam **com o pé no ar**. E a caminhada recomeçava sempre do quadro 0, então
partir e parar davam um pulo de pose.

**Feito:** `core/animation-state.ts` (novo, dado puro sem renderizador) com os estados e seus rótulos
(o mesmo nome no Studio e na CLI: Parado, Andando, Trabalhando…), `restFrame` (o quadro que o ciclo
repete; empate, o primeiro), `entryMode`/`startAt` (regra de entrada por estado), `playOrder` (o ciclo
girado para começar no descanso) e `motionOf`. `characters.ts` passou a usar isso em três pontos:
`poseOf`/`poseFrames` (clipe + espelho + em que quadro começa), o parado sem clipe (agora no quadro de
descanso) e o parado derivado do export do Estúdio; `sprite.entry` guarda a regra por estado.
`clipSchema` agora monta a lista de estados a partir de `motions` (não repete a lista à mão).

**Na tela e na linha de comando (mesmas funções puras):** o painel do personagem no Studio ganhou o
seletor de **estado** (os quinze, marcando os vazios), os quatro lados do estado com quadros e q/s, a
**entrada** do estado (padrão / começa de pé / começa do primeiro quadro), o botão de tirar o estado do
sprite e a prévia mostrando o estado escolhido. `npm run characters -- <projeto> show|clip|entry`
(aceita "trabalhando" e "baixo" como o criador lê), ensaio por padrão, `--write` valida o projeto
antes de gravar; o formato antigo de `comandos.json` continua igual e ganhou `character.clip.remove` e
`character.entry`. O desenho no jogo, no Studio e no Phaser passou a usar `poseOf` + `poseFrames`
(um só lugar decide o quadro).

**Provas:** `tests/animation-state.test.ts` **6/6** (quadro de descanso e ciclo girado; export do
Estúdio para de pé; entrada configurável e volta ao padrão; clipe por estado e queda; CLI gravando e
ensinando; uso errado, estado desconhecido e quadro fora da folha). Suíte **974/974**, `tsc --noEmit`
0 erros, build verde, capacidade `character-animation` no catálogo (**53 capacidades, 39 prontas**).
Limites ditos em `docs/ANIMATION.md`: a troca é por quadro (não interrompe a passada nem mistura
folhas).

**Próximo passo do D:** D3 (cutscene com timeline) — depois D4 (interface responsiva), D5 (economia em
tela), D6 (missões em tela) e D7 (localização).

### 01/01/2027 (22) — Lote D, item D3: cutscene com linha do tempo (fala, câmera, espera, efeito) e pulável

**A escolha que fez o item caber no motor:** cutscene **é uma receita de evento**. O executor que já
existe (`EventRunner`), as barras de cinema (`cutscene.set`), a câmera (`camera.focus`), a espera
(`wait`), o tremor/o clarão/o escurecer (`camera.shake`, `camera.flash`, `transition.fade`) e o
**Pular** (a marca `skippable`, com `EventSkipped`) já estavam lá. O que faltava era a **linha do
tempo**: montar isso em marcas, ler de volta e editar em tela e em comando.

**Feito:** `core/cutscene.ts` (novo, dado puro) com o esquema das quatro marcas, `cueStep` (marca →
passo de evento) e `stepCue` (caminho de volta, para mostrar a linha do tempo de uma receita que já
existe), `describeCue` (o texto que o criador lê), `cueSeconds`/`timelineOf` (marcas em ordem, tempo
aproximado e os passos que não são marcas), `isCutscene`, `newCutscene` (já com as barras de cinema
ligadas e pulável), `addCue` (no fim ou em posição), `removeCue`, `moveCue` e `setSkippable`.
`tools/cutscene.ts` + `npm run cutscene -- list|show|new|add|move|remove|skippable|check`: aceita
"câmera"/"espera" ou `camara`/`efeito`, ensaio por padrão, `--apply` valida o workspace antes de gravar
(entidade que não existe, zoom fora de 1–3 e efeito desconhecido não entram), códigos 0/1/2/3 e `check`
que acusa cutscene com marcas e sem pulável. No Studio entrou a aba **Cinema** (`cinema-view.ts`, ícone
próprio): lista à esquerda, cartões das marcas com subir/descer/remover e campos no lugar, "Adicionar"
(Fala, Câmera, Espera, Efeito), caixa "O jogador pode pular" e o tempo aproximado no cabeçalho.

**Provas:** `tests/cutscene.test.ts` **5/5** (marca ↔ passo e linha do tempo lida de volta; entrar em
posição, mover, tirar dizendo o que saiu e desligar o pulável; a cena rodando no `EventRunner` na ordem
— barras, fala, câmera, espera, tremor — e o pulo no meio da espera terminando como `skipped`, sem
Pular quando a marca não está; CLI montando as quatro marcas, gravando só com `--apply`, movendo,
tirando, conferindo e devolvendo JSON; uso errado, tipo desconhecido e entidade que não existe).
Suíte **981/981**, `tsc --noEmit` 0 erros, build verde, capacidade `cutscene-timeline` (**54
capacidades, 40 prontas**). Limites ditos em `docs/CUTSCENE.md`: a linha do tempo é sequencial (sem
passos em paralelo nem ramificação), cobre as quatro marcas, não tem prévia dentro do Studio e não
serve como efeito inicial do mapa.

**Próximo passo do D:** D4 (interface que se ajusta à tela) — depois D5 (economia em tela), D6
(missões em tela) e D7 (localização).

### 01/01/2027 (23) — Lote D, item D4: a tela cresce com a janela e a conferência "cabe na tela?" em 1280 · 1920 · 2560

**O achado que virou o item:** a conta para a interface acompanhar a janela **já existia** em
`core/display.ts` (`uiScale` = largura ÷ 1920, mínimo 0,6) e **não era usada por ninguém** — o HUD
nascia com letra de 14px em qualquer monitor. O que faltava: publicar esse número para o estilo e
conferir que a mesma tela cabe nas três janelas do item.

**Feito:** `core/ui-fit.ts` (novo, dado puro) com os números do estilo num lugar só (margem 10,
intervalo 6, letra 14/20/11, retrato 40, barra 54+6+90, casa 40, folga do botão 16+16, quebra de
texto 340) e a medida por componente → grupo → casa da grade (as nove do CSS: cada lado com a largura
do que precisa, o meio com a sobra), devolvendo as caixas e os problemas **sobra** (maior que a
janela), **cortado** (passa da borda) e **sobreposição** (duas caixas uma sobre a outra); mais
`fitUi`/`fitsAll`/`fitLines`. No jogo: `runtime-phaser/ui.ts` publica `--ui-zoom` na página com
`uiScale(window.innerWidth)` e acompanha o `resize` (um só ouvinte para o jogo inteiro, com guarda
para rodar fora do navegador); `ui.css` ganhou `zoom:var(--ui-zoom,1)` em `.ui-screen` e
`.ui-text{max-width:340px}`. No Studio (aba Telas): debaixo da lista de telas, "Cabe em 1280×720 ·
1920×1080 · 2560×1440" ou "Não cabe: …" com o grupo e o tamanho que ele pede. Na linha de comando:
`npm run ui-fit -- <arquivo> [--bars N] [--json]`, lendo workspace do Studio ou projeto solto, com o
validador antes, saídas 0/1/2/3.

**A conta que fecha o item:** porque o crescimento é proporcional à largura, **a proporção é a mesma
nos três tamanhos** (1440/1,33 = 1080/1 = 720/0,67) — o que não cabe em 1280 também não cabe em 1920
e em 2560. O teste fixa isso: o número de problemas não muda e a caixa em 2560 tem exatamente o dobro
da de 1280.

**Provas:** `tests/ui-fit.test.ts` **4/4** (escala 0,67/1/1,33 e mínimo 0,6 com as telas padrão
cabendo; 40 botões na vertical dando **sobra** e três grupos altos em cima/meio/baixo dando
**sobreposição**, com o número de problemas igual nos três tamanhos; contrato do estilo e do
renderizador, com a caixa de fala **sem** `--ui-zoom` para não mexer nos 24px dela; CLI dizendo que o
projeto de exemplo cabe, acusando a tela de 40 botões com o nome do grupo e saindo 3 em arquivo
inválido). Suíte completa verde (987/987), `tsc --noEmit` 0 erros, capacidade nova `responsive-ui`
(**55 capacidades, 41 prontas**), documento `docs/UI-FIT.md` com os limites ditos: é conta pelos
números do estilo (não medição de navegador), cobre as telas do projeto nas três janelas 16:9, e as
janelas do HUD do jogo, a tela de título e as caixas de fala seguem com o contrato próprio
(`tests/window-fit.test.ts`).

**Próximo passo do D:** D5 (economia em tela) — depois D6 (missões em tela) e D7 (localização).

### 01/01/2027 (24) — Lote D, item D5: a economia numa tela só (oferta, preço, custo e desbloqueio) com o mesmo validador

**O buraco que o item tapou:** `Economia` estava na lista de "Em breve" da aba Sistemas, e os números
(o preço de cada oferta, o custo de cada obra, em que marco cada coisa abre) viviam espalhados no
arquivo do jogo — o desbloqueio, pior, era um número solto (`from: 3`), sem dizer de que marco se
tratava.

**Feito:** `core/economy-screen.ts` (novo, dado puro) com `economyScreen(project)` — uma leitura só:
moedas, ofertas da loja, preços (de item, de melhoria com a escada "3 → 5", rara e lua cheia), custos
(obra com horas, peça, terreno, com o texto `madeira:12, pedra:4`) e desbloqueios, cada um com o marco
em palavras (`marco 3 — «Primeiro vizinho»`); mais `problems` com o que o validador do projeto não pega
sozinho (oferta fora do catálogo, oferta repetida, custo com material que não existe, moeda da loja
fora da lista, marco além da Jornada). `editEconomy(project, commands)` aplica dez comandos
(`currency.initial`, `offer.put/remove/price/count`, `item.price`, `upgrade.prices`, `shelf.price`,
`cost.set`, `unlock.set`) em **tudo ou nada** e termina no `validateProject` — o mesmo validador. No
Studio entrou a aba **Economia** (`studio/economy-view.ts`, ícone de moeda), com as cinco seções, o
filtro por nome e o bloco "O que não fecha"; "Economia" saiu de "Em breve" em Sistemas. Na linha de
comando: `npm run economy -- show|check|offer|take-offer|price|cost|unlock [--apply] [--json]`, ensaio
por padrão, gravação só com `--apply` (arquivo temporário e troca no lugar), saídas 0/1/2/3.

**Na ilha de verdade:** `npm run economy -- check Projects/island-demo/island-demo.freedom.json` →
60 ofertas, 573 preços, 59 custos, 90 desbloqueios, tudo fecha (0 problemas) — e os desbloqueios saem
com o nome do marco, não com o número.

**Provas:** `tests/economy-screen.test.ts` **4/4** (a leitura com o marco em palavras; a edição de oito
comandos numa rodada, com o projeto original intacto e os erros certos; o "o que não fecha" com quatro
defeitos plantados; a linha de comando de ponta a ponta, do ensaio ao `--apply`, com uso errado 2 e
alvo inexistente 3). Capacidade nova `economy-screen` (**56 capacidades, 42 prontas**),
`docs/ECONOMY-SCREEN.md` com os limites ditos: a tela **edita o que já existe** (criar item/obra/moeda
continua nas outras telas), preço de melhoria mexe o primeiro degrau na tela e a escada inteira em
comando, desbloqueio por conquista/descoberta (`origins`) não entra nesta lista, e o mercado rotativo
segue com tela própria (`docs/MARKET.md`).

**Próximo passo do D:** D6 (missões em tela) — depois D7 (localização).

### 01/01/2027 (25) — Lote D, item D6: a missão vira dado e ganha tela (passos, objetivos e recompensa) com o mesmo validador

**O buraco:** "Missões" estava em "Em breve" na aba Sistemas e a missão só existia como **ações de
evento** (`quest.start`, `quest.task`, `quest.finish`) escrevendo variáveis soltas — não havia onde
escrever os passos, os objetivos e a recompensa, e o objetivo de uma missão não era nem um dado.

**Feito:** `core/quests.ts` (novo) — a missão como dado em `project.quests`: `id`, `name`, `summary`,
`giver` (personagem), `from` (marco da Jornada), `steps[]` (`id`, `name`, `hint`, `goals[]`) e
`reward` (itens, moedas, desbloqueios). Os **objetivos são os mesmos dos marcos** (`goalSchema`:
rótulo, medida, quantos, `of`, `items`), então a tela já os escreve como o criador lê ("Colher
morangos — 5 contador do jogo (harvest)"), e `project.quests` entrou no `projectSchema`.
`core/quest-screen.ts` (novo) com `questScreen` (leitura + o "não fecha"), `questProblems` e
`editQuests` (nove comandos em **tudo ou nada**, `validateProject` no fim). O "não fecha" reusa o
**mesmo auditor dos objetivos dos marcos** (`auditProgression`, trocando só o dono da queixa) e ainda
acusa item/moeda de recompensa fora do catálogo, personagem que não existe e marco além da Jornada —
o que o validador de forma não pega. No Studio entrou a aba **Missões** (ícone de pergaminho), com
lista, nome/resumo/quem dá/abre em, passos com subir-descer-remover, objetivos com medida/quantos/de/
itens, recompensa em três campos escritos e o bloco "O que não fecha"; "Missões" saiu de "Em breve".
Na linha de comando: `npm run quests -- list|show|check|new|step|goal|drop|step-remove|reward|giver|
from|remove [--apply] [--json]`, ensaio por padrão, gravação só com `--apply` e validador antes,
saídas 0/1/2/3.

**Honestidade sobre o alcance:** a missão é **dado de autoria**; quem liga e desliga os passos no jogo
continua sendo a ação de evento, com `questId` = id da missão e `taskId` = id do passo (os mesmos ids).
Painel de missões no jogo, contagem automática do objetivo e entrega da recompensa **não** existem
ainda — por isso a capacidade `quests` **continua parcial** e a nova capacidade `quest-screen` é que
fica pronta (a tela e a edição).

**Provas:** `tests/quests.test.ts` **4/4** (leitura com objetivo e recompensa escritos e marco pelo
nome; edição de sete comandos numa rodada com o projeto original intacto e os erros certos, incluindo
último passo/último objetivo/passo repetido; o "não fecha" com cinco defeitos plantados e o validador
de forma aceitando tudo; a linha de comando do ensaio ao `--apply`, com `check` saindo 1 e voltando a
0 depois do `drop`, e os códigos 2 e 3). **57 capacidades (43 prontas)**, `docs/QUESTS.md` com os
limites ditos.

**Próximo passo do D:** D7 (localização) — o último do lote.

### 01/01/2027 (26) — Lote D, item D7: os textos do projeto fora do código, com tabela por idioma e queda para pt-BR (feito em parte, e o resto dito)

**O que já existia e o que faltava:** o projeto guardava `settings.language` (pt-BR/en-GB) e **nada
usava** — trocar o idioma não mudava uma letra no jogo. O pacote de evento já tinha o formato certo de
tabela (`fallback` + `translations`), mas o projeto não tinha tabela nenhuma, nem chaves para os
textos, nem tela, nem comando.

**Feito:** `core/localization.ts` (novo) com a tabela `project.localization` na mesma forma do pacote
de evento, o **catálogo de chaves estáveis** (`textCatalog`: `fala:<receita>:<n>`,
`item:<id>:name|description`, `missao:<id>:name|summary|passo:<passo>:name|hint|objetivo:<n>`,
`marco:<n>:name`, `tela:<tela>:name|<widget>:text|label`, `personagem:<id>:name`), `localize` (idioma
pedido → queda pt-BR → texto original) e `textTranslator` (traduz por texto de origem, para o motor
aplicar a tabela onde só recebe a frase pronta). `core/localization-screen.ts` (novo) com
`localizationScreen` (linhas com original, tradução, "falta" e "chave que não existe") e
`editLocalization` (`text.set`/`text.remove`/`language.ensure`, tudo ou nada, `validateProject` no
fim, e o idioma de queda protegido: o texto original mora no projeto). No Studio, o painel **Idiomas**
entrou na aba Sistemas, junto do "Idioma padrão": escolhe o idioma do jogo, filtra, e cada texto tem
uma caixa com o português no lugar do texto vazio e o estado ao lado (traduzido / em português
(queda) / sem tradução). Na linha de comando: `npm run lang -- keys|missing|set|remove|check
[--lang xx] [--apply] [--json]`, ensaio por padrão, gravação só com `--apply` e validador antes,
saídas 0/1/2/3. E o **renderizador das telas do projeto** (`renderScreen`) ganhou o tradutor: os
textos e rótulos de botão das telas saem da tabela na língua escolhida, com queda para o português; o
mesmo tradutor foi ligado no preview do Studio e na simulação.

**O que ficou de fora, dito com todas as letras:** (1) os textos do **próprio motor** (janelas do HUD,
pausa, mochila, loja, tela de título) continuam em português no código — virar cada um para chave é
uma passada longa, arquivo por arquivo; (2) a **caixa de fala do jogo** ainda não lê a tabela do
projeto (o tradutor por texto de origem está pronto e testado, falta ligá-lo no caminho do evento até
a fala). Por isso o D7 está marcado **feito em parte** e a capacidade `localization` continua
**parcial** — o resto está nomeado no próprio roadmap.

**Provas:** `tests/localization.test.ts` **4/4** (o catálogo com uma chave por texto e nenhuma
repetida; a queda para pt-BR nas quatro situações, incluindo idioma sem tabela e o tradutor por texto
de origem; traduzir em tudo-ou-nada com o projeto original intacto, a "falta" dita e a chave órfã
acusada, e o idioma de queda protegido; a linha de comando de ponta a ponta, com ensaio que não grava,
`--apply` gravando, remoção voltando ao português e os códigos 2 e 3). `docs/LOCALIZATION.md`.

**Fim do Lote D:** D1 a D6 feitos, D7 fechado na terceira rodada (item 27 + item 28 abaixo). Próximo
trabalho a decidir com o criador (frente Oráculo ou Lote E).

### 01/01/2027 (27) — D7, segunda metade: as falas e os textos do próprio motor saem do código

**O que faltava do diário 26:** (1) a caixa de fala do jogo não lia a tabela; (2) os textos do próprio
motor (pausa, configurações, janelas do HUD) estavam literais em português no código.

**Falas:** o caminho do evento até a fala tem um lugar só — o port do preview (`studio/preview.ts`).
Ali a linha dita (`showDialogue`) e a pergunta (`chooseDialogue`) passam a ser traduzidas pelo
**tradutor por texto de origem** (`textTranslator`, já testado): a frase em português acha a chave
(`fala:<receita>:<n>`) e sai na língua escolhida, com queda para o português; o **nome de quem fala**
passa pelo mesmo caminho (`personagem:<id>:name`).

**Textos do motor:** nasceu `core/strings.ts` — um catálogo com **uma chave por frase visível**
(português como base), `engineText(chave, tabela, idioma)` com a mesma queda (idioma → queda →
português do código), `setEngineTexts` (o jogo guarda o idioma em uso) e `t(chave)`, que as janelas do
motor chamam. As frases do motor entram no **catálogo do projeto** como `motor:<chave>`, então
aparecem sozinhas no painel **Idiomas** e no `npm run lang -- keys/missing`, e a tradução entra pela
mesma tabela (nada de tabela paralela). Saiu do código: a **janela de pausa** inteira (título,
Continuar, Salvar, Carregar, Configurações, dicas), a **janela de configurações** inteira (Som, Tela,
Desempenho, Jogo, Controles e todas as opções, "Restaurar padrão", dicas), os **títulos das janelas do
HUD** (Inventário, Armazém, Jornada da Ilha, Plantar, Reciclagem, Mercado, Presentear) e o botão
**Mochila**. O idioma em uso é publicado no mesmo lugar que monta as mensagens do jogo
(`previewMessages`), que o preview, a simulação e a aba Telas já chamam.

**Contrato de teste que mudou (e por quê):** `tests/save-slots.test.ts` exigia os literais
`'Continuar'`, `'Salvar'`, `'Carregar'`, `'Configurações'` dentro de `game-menus.ts`. Com o D7 eles
mudaram de casa: o teste passou a exigir essas palavras no **catálogo do motor** (`core/strings.ts`) e
as chaves (`t('pausa.continuar')`…) no menu — a intenção ("a pausa tem esses rótulos") continua
coberta, agora no lugar certo.

**O que continua faltando (nomeado):** o resto dos rótulos do HUD (botões e listas dentro das janelas),
a **tela de título**, os rótulos das **escolhas** de `dialogue.choose` e os avisos/notificações. Cada
peça nova é o mesmo passo: frase em `engineTexts` → `t('chave')` no lugar do literal → tradução pela
tabela.

**Provas:** `tests/localization.test.ts` **5/5** (o catálogo do motor dentro do do projeto com
`motor:<chave>` e o texto original; a queda `engineText` nas três situações; `t()` lendo o idioma em
uso; e o contrato de `game-menus` pedindo pausa e configurações por chave, sem os títulos literais) e a
suíte completa **1014/1014**.

**Nota de convivência:** `packages/core/capabilities.ts` segue com a nota antiga da capacidade
`localization` porque o arquivo tem, na árvore de trabalho, a capacidade nova de outra sessão
(`ui-window`) — atualizar a nota ali junto levaria o trabalho dela no meu commit; fica registrado aqui
e no `docs/LOCALIZATION.md`.

### 01/01/2027 (28) — D7 fecha: os quatro itens que faltavam

O criador pediu para fechar os quatro itens que o item 27 tinha deixado em aberto. Foram todos.

**1. As escolhas de fala.** O catálogo do projeto passou a dar chave também a cada **rótulo de escolha**
de uma pergunta (`escolha:<receita>:<id>`, onde de `fala`); no caminho do evento
(`studio/preview.ts`) a lista de escolhas passa pelo mesmo tradutor, então pergunta, fala, nome de quem
fala e rótulo de escolha saem todos na língua escolhida.

**2. A tela de título.** Os quatro botões e o aviso de "sem save" saíram do código (`titulo.*`), e o
idioma do projeto é publicado **antes** de a tela de título montar (`studio/sim-view.ts` chama
`setEngineTexts`), para o título já nascer na língua certa.

**3. As janelas do jogo, por dentro.** O que era um título solto virou as 175 frases do HUD: mochila,
armazém, loja, moradores, ficha, jornada/coleções, plantar, reciclagem, mercado, presente, humor do
morador, avisos e histórico. Junto foram as outras telas do motor — janela da casa (41 frases), mapa
(25), construir (44), teclas (9), treino (7), garrafa (4), caixa de fala, carregando, avisos da
descoberta (13) e a tela de salvar/carregar (30). O catálogo do motor tem agora **461 frases**.

**4. Os avisos.** O aviso na tela e o histórico de avisos pedem por chave; além disso as **dicas de
descoberta** (`core/first-steps.ts`) e os **rótulos dos marcos/conquistas** (`core/milestones.ts`)
saíram do código, então o aviso de conquista já sai traduzido.

**Como foi feito (sem erro à mão):** um conversor (fora do repositório, em `tools` temporário) lê cada
arquivo com um leitor de verdade — pula comentários, lê strings e templates inteiros — acha as frases
em português, dá a cada uma uma chave (`hud.*`, `casa.*`, `mapa.*`, `construir.*`, `salvar.*`,
`titulo.*`, `dica.*`, `jornada.*`…), escreve a entrada no catálogo do motor e troca o literal por
`tx('chave')`. O primeiro passe estragou seletores CSS com aspas dentro (`[aria-label="Inventário"]`)
e se perdeu em templates com `${}`; foi desfeito e refeito com o leitor correto. Duas armadilhas de
verdade apareceram e foram tratadas à mão: na **janela da casa** os nomes dos filtros eram **também os
nomes dos ícones** (virou `FILTERS` + `FILTER_LABELS`); e textos que são **dado** (a atividade
`Sem material`, teclas `Enter`/`Escape`) ficaram como estavam.

**Testes que passaram a olhar dois lugares:** sete arquivos de teste procuravam certas frases dentro
do módulo (`save-slots`, `menus-mockup`, `window-fit`, `title-screen`, `balloons`, `jornada`). Como o
D7 move as frases para o catálogo, esses testes passaram a procurar no módulo **e** em
`core/strings.ts` (a intenção — "essa frase existe e é mostrada" — continua coberta).

**Prova nova, de completude:** nasceu `tests/engine-texts.test.ts` com quatro testes: (1) toda chave
pedida com `t()`/`tx()` existe no catálogo; (2) o catálogo não repete chave e toda frase tem texto;
(3) **nenhuma frase visível em português ficou solta** nos 18 módulos do jogo (mesmo leitor do
conversor, com a lista do que não é texto de tela); (4) a queda idioma → português continua valendo.
Suíte completa **1025/1025**.

**O que fica fora, de propósito (nomeado no `docs/LOCALIZATION.md`):** o painel de desenvolvimento, as
mensagens do editor/Studio, as frases com número soldado no texto (`Fulano, nível 3`) e as exceções
internas em inglês.

**Limites que continuam (outra sessão):** o `tsc` acusa erro em `studio/sim-view.ts` (`heldLight`) e
em `tests/tmp-lampiao.test.ts` — trabalho dela em andamento, intocado por mim.

### 01/01/2027 (29) — as frases com número ou nome viram modelo com marcador

O criador aprovou o passo que faltava e pediu para **não** mexer no painel de desenvolvimento (ele
reestrutura depois). Feito só o resto:

**O motor ganhou marcador.** Em `core/strings.ts`: `fill(texto,{...})` troca `{nome}` pelo valor,
`tf('chave',{...})` é a frase do motor já preenchida, `placeholdersOf(texto)` diz quais marcadores a
frase pede. Marcador sem valor vira vazio (nunca aparece `{preco}` na tela) e zero é valor, não vazio.

**O que saiu do texto soldado** (38 frases): todas as frases que juntavam número ou nome no próprio
texto, em duas formas — **modelo com `${}`** (`Vender por ${n*price}`, `Mochila de ${p.name}`,
`Dia ${view.day} da ilha`, `Escolha ${pick.choose}`, `Enfeites 3/8`, `Quadrado 2,3`, `Nv 4 · falta
praticar 2`, `Apagar a ilha X?`…) e **concatenação** (`'Presentear '+nome`, `'Cancelar: '+nome`,
`'Ver X no mapa'`, `'Precisa de: …'`, `'na prateleira × 3'`, `'Casa de X'`, `'Tenda de X'`,
`'Sair…`). Também as 4 frases longas (mais de 70 caracteres) que a primeira passada não viu — e o
teste passou a olhar até 260 caracteres, fechando o furo do próprio teste.

**Prova nova:** o teste agora confere, chamada por chamada, que `tf('chave',{...})` passa
**exatamente** os marcadores que a frase do modelo pede (marcador faltando apareceria cru na tela; a
mais apareceria sobrando). Três chaves colidiram com frases já existentes (`hud.presentear`,
`hud.ver_no_mapa`, `hud.cancelar_tarefa`) e viraram `_nome` — o teste pegou as três.

**Testes:** suíte **1028/1028**, `tsc` limpo. Contratos atualizados onde a frase mudou de forma
(`abilities`, `camping`, `save-slots`).

**Fora, de propósito, e agora dito no `docs/LOCALIZATION.md`:** o painel de desenvolvimento (que o
criador vai reestruturar), as mensagens do editor/Studio, as exceções internas em inglês e os recados
longos de auditoria dos marcos (falam com o criador, não com quem joga).

### 01/01/2027 (30) — Lote E, item E1: o jogo roda sem tela, com semente, e o mundo repete

O criador aprovou o próximo passo e a frente é minha por divisão (Oráculo fica com marcos/ícones e o
motor de IA; simulação, balanceamento, desempenho, exportação e benchmarks são do Cline). Comecei pelo
**E1**.

**O que entrou.** `core/sim-runner.ts`: `runSimulation(workspace,{days,seed,dayLengthMs,save,extraTicks})`
roda a **mesma classe `Game`** do jogo, sem DOM, e devolve resumo (turnos, dias, dia/hora/clima/estação,
gente, tarefas, obras, colheita, animais, moedas, itens), **hash** do estado (dia, hora, clima e o mundo
inspecionado) e o próprio estado. `tools/sim.ts` + `npm run sim` — `--days`, `--seed`, `--template`,
`--day-ms`, `--json`, com recusa explicada para entrada errada. `docs/SIMULATION.md`.

**O conserto que o E1 exigiu no motor.** O `Game` recebia um sorteio de fora, mas **só usava no
construtor**: conversas, cenas do dia, presentes, animais e o upgrade de animal sorteavam por
`Math.random`. Agora existe um `rand` do jogo (o que veio da semente) usado nesses lugares, e o
`nextRandom()` público; os **eventos** receberam `EventPort.rand` (o `worldPort` entrega o sorteio do
jogo) — então `random.number` e `flow.random` também seguem a semente. `UNSEEDED_SOURCES` encolheu:
ficaram clima e relâmpago (desenho) e a tela de título (menu).

**Gate cumprido:** (1) dois **processos** separados rodando `tools/sim.ts` com a mesma semente dão o
mesmo hash e os mesmos turnos; (2) **30 dias de jogo sem render** rodam em ~1,5 s com `--day-ms 60000`
(5.934 turnos, dia 31), sem `document` nenhum; (3) a semente entra no sorteio do jogo, conferida
sequência contra sequência com `seededRandom`.

**Honestidade sobre a semente:** nos modelos pequenos (`farm`, `adventure`, `blank`) 3 dias ainda não
sorteiam nada que mude o mundo — outra semente dá o mesmo hash, e o teste **diz isso** em vez de fingir.
O que o gate cobra (repetir com a mesma semente) está coberto, e a semente entra no jogo (teste
próprio).

**Suíte 1033/1033, `tsc` limpo.** Próximo: E2 (simulador de balanceamento em cima desta base).

### 01/01/2027 (31) — Lote E, item E2: o balanceamento em três perguntas

**O que entrou.** `core/sim-balance.ts`: `runBalance(workspace,{days,seed,dayLengthMs,droughtMinutes})`
roda o mundo do E1 e devolve o relatório: **tempo até desbloqueio** (lista em ordem: dia, minuto de
jogo ativo, tipo — marco, desbloqueio, conquista, achado — e o nome que o jogo mostra, tudo vindo do
registro que o jogo já faz desde o P127), **fluxo de moedas** (uma amostra por dia de jogo, saldo,
dias com entrada, melhor dia, dia da primeira moeda) e **gargalo** (um veredito só, na ordem
calendário → material → moedas → seca → nada), mais os avisos do P137 e a leitura numa frase.
`tools/balance.ts` + `npm run balance`: `--days`, `--seed`, `--seeds 1,2,3`, `--template`,
`--day-ms`, `--json` e **`--project <arquivo>`** — dá para medir o próprio jogo, não só os modelos.
`docs/SIMULATION.md` ganhou a seção do balanceamento; capacidade `balance-sim`.

**Para isso o E1 ganhou a linha do tempo:** `runSimulation(...,{trace:true})` guarda uma amostra por
dia de jogo (moedas, itens, gente) — barato, sem inspecionar tudo a cada dia.

**Gate cumprido:** (1) mesma semente → mesmo relatório (teste compara o relatório inteiro, menos o
tempo de máquina) e o hash é o mesmo do `runSimulation`; (2) tempo até desbloqueio sai com dia e
minuto (marco satisfeito no dia 1 aparece como `dia 1 · 0 min`); (3) fluxo de moedas conferido
dia a dia (teste com amostras feitas à mão: diferenças, melhor dia, primeira moeda) e, sem economia,
o relatório diz que não há moedas a medir; (4) gargalo de calendário sai quando um marco já tem as
metas prontas e só espera o dia, com o aviso do jogo ao lado.

**Duas honestidades.** A primeira: num marco liberado **antes** do dia dele (o primeiro, num jogo
novo) a conta de espera do calendário do P127 fica com número grande — o balanceamento só acusa
espera de calendário quando ela **de fato** segurou o marco (saiu no dia ou depois). A segunda: a
simulação não tem jogador apertando botões, então num jogo com economia ninguém vende; rodando 5
dias do próprio jogo (`--project island-demo.freedom.json`) o relatório mostra `moedas 0 → 0` e
aponta `moedas` como gargalo, em vez de inventar movimento. O projeto do jogo é mais pesado: 5 dias
em ~11 s (contra ~1,5 s dos modelos).

**Suíte 1038/1038, `tsc` limpo.** Próximo: E3 (inspeção de jogo e cenários em lote).

### 01/01/2027 (32) — Lote E, item E3: ler o mundo em palavras e comparar mundos

**O que entrou.** `core/sim-inspect.ts`: `inspectView(state, project)` monta a vista nomeada do que a
simulação devolveu — gente (nome, id, atividade, fome/energia/humor, avisos, mochila, o que faz),
economia (carteira, armazém, mochila da vila, espaços), obras (progresso, horas e construtores que
faltam, material que falta), colheita, animais e marcos (quantos, qual o próximo e quanto de cada
meta) — e `inspectText(view)` escreve isso em texto curto. Os nomes vêm do projeto (`economy.items`,
`economy.currencies`); item sem nome mostra o id, **sem inventar**. Projeto sem economia diz isso em
vez de fingir zeros. `core/sim-batch.ts`: `diffStates(a, b)` compara dois estados e aponta o caminho
de cada diferença (listas por posição, contagem total à parte do limite da lista) e
`runBatch(workspace, cenários)` roda vários mundos contra o primeiro, marcando o repetido como
`identicalTo`. As medições de ritmo (`progression.metrics`) ficam fora da comparação por padrão.
`tools/inspect.ts` + `npm run inspect`, sozinho ou com `--batch` (exemplo em
`examples/sim/lote.json`). `docs/SIMULATION.md` ganhou a seção; capacidade `game-inspect`.

**Lido no próprio jogo (3 dias, semente 1):** "Conélio (noah) — Indo dormir · fome 0,61 · energia
0,98 · humor 0,66"; "Carteira da vila: Moedas 0 · Conchas 0"; "Armazém (0 tipo(s)): —"; "Mochila da
vila (24 espaço(s)): Machado 1"; "Obras (1): Tenda — pronta"; "Marcos: 1/10 alcançados · próximo:
Um teto (Primeira casa pronta 0/1, Pratos cozinhados 0/3, Colheitas 0/5, Comidas guardadas 0/10)".
É o inventário, as tarefas e a economia legíveis, com o nome que o jogador vê.

**Gate cumprido:** (1) inventário, tarefas e economia saem legíveis (teste da vista e do texto, com
nomes do projeto e id quando não há nome); (2) o lote compara estados — cenário repetido sai igual à
base e reconhecido como o mesmo mundo, mais dias mostram 6 diferenças com caminho (`climate.day:
4 → 6`), e o que é ritmo fica fora; (3) a linha de comando lê o mundo e o lote, e recusa modelo
desconhecido e arquivo que não existe.

**Dois consertos de leitura que apareceram olhando a saída:** a contagem de espaços que a vista usava
era a da **mochila da vila**, não a do armazém — a linha foi separada ("Armazém (N tipo(s))" e
"Mochila da vila (N espaços)"); e uma obra **pronta** não mostra mais "faltam N construtores", que
só faz sentido enquanto falta construir.

**Suíte 1043/1043, `tsc` limpo.** Próximo: E4 (desempenho por módulo).

### 01/01/2027 (33) — Lote E, item E4: quanto pesa e quanto custa cada módulo

**O que entrou.** `core/module-cost.ts`: `measureTickMs` (mundo novo com a mesma semente, aquecimento,
`ticks` cronometrados, mediana/mínimo/máximo), `selectionOf` (a seleção de módulos do projeto, ou a
padrão do perfil 2d) e `moduleCosts` — para cada módulo do catálogo: ligado/obrigatório, pacotes npm
que declara, **peso** do pacote (o primeiro que traz paga; os outros dizem `dividido com …`) e o
**turno do núcleo** com o módulo desligado, com **delta** e **ruído** ao lado. `tools/cost.ts` +
`npm run cost`: lê o peso em `node_modules` (arquivo de entrada do pacote, bruto e gzip), aceita
`--ticks`, `--repeats`, `--measure a,b`, `--template`, `--project`, `--json`. `docs/PERFORMANCE.md`
ganhou a seção; capacidade `module-cost`.

**O erro de medição que a primeira tentativa mostrou (e o conserto).** Medindo a referência primeiro
e cada módulo depois, o turno saía 0,41 ms na referência e 0,16–0,23 ms nos módulos: **delta falso de
−0,2 ms**, que faria crer que desligar módulo acelera o jogo. Não era o módulo: era o aquecimento do
motor (JIT) — quem mede primeiro paga a conta. Agora as medições são **intercaladas** (referência e
cada módulo, um logo depois do outro), a primeira rodada inteira é descartada e o ruído vai escrito
no relatório (`dentro do ruído ±0,05`). Com isso os deltas ficam em ~0, como devem.

**O que o número diz.** Os módulos do catálogo ligam o **renderizador** (áudio, luz, partículas,
filtros, câmera — `runtime-phaser/module-wiring.ts`) e o núcleo **não lê a seleção**: desligar um
módulo não muda o turno do núcleo. O relatório diz isso na cara, em vez de inventar ganho. Peso real
achado: `phaser` 9,3 MB (1,6 MB gzip) cobre 9 módulos (sprites, tilemaps, camera, filters, lighting,
particles, tweens, audio, physics); `spectorjs` 1,2 MB (308 KB gzip); `zod` declara uma entrada de 422 B que só re-exporta — daí a
leitura somar a pasta do pacote quando a entrada tem menos de 4 KB, em vez de dizer que a biblioteca
não pesa nada. Núcleo medido no modelo farm: ~0,22 ms por turno.

**Gate cumprido:** (1) turno medido com ruído declarado e ordem mínino ≤ mediana ≤ máximo; (2) cada
módulo sai com peso, ligado/desligado, turno e delta (o obrigatório não finge número; quem não foi
pedido diz `não cronometrado`); (3) a seleção do arquivo manda (módulo fora sai desligado);
(4) a linha de comando mostra e recusa turno zero e modelo desconhecido.

**Suíte 1047/1047, `tsc` limpo.** Lote E fechado (E1–E4).

### 01/01/2027 (34) — Lote F, item F1: o jogo sai numa pasta e abre sozinho no navegador

**O que entrou.** `core/export-game.ts` (peças puras: ler a página construída, fechar a conta dos
pedaços que o jogador baixa seguindo os `import`, gerar o servidorzinho estático em Node, os atalhos
`Jogar.bat`/`jogar.sh` e o `COMO-JOGAR.txt`) e `tools/export.ts` + `npm run export`, que copia e
grava: `index.html` (a `play.html` construída, com o **título do jogo**), `assets/` só com o que o
jogador usa, `media/<id>/` só deste jogo, `audio/ art/ brand/` do motor, `jogo.freedom.json` inteiro,
`servir.mjs`, atalhos e leia-me. `--project`, `--out`, `--root`, `--build`, `--no-media`, `--json`.
`docs/EXPORT.md`; capacidade `game-export`; `jogo-exportado/` fora do Git.

**Gate cumprido (medido, não prometido):** o teste monta um build de mentira com um `main-*.js` de
Studio dentro, exporta, **sobe o `servir.mjs` de verdade** e busca: a raiz devolve a página com o
título do jogo (200), `jogo.freedom.json` (200), `assets/play-abc.js` (200) e
`assets/main-studio.js` **404** — o Studio não existe na pasta. Também recusa sair da pasta
(`../..` → 403/404) e o comando recusa arquivo sem `rules`, projeto que não existe e build ausente
(dizendo "rode `npm run build`").

**Medido no jogo da ilha:** motor 6,9 MB (5 pedaços: play, sim-view + CSS, renderizador, zod),
mídia do jogo 37,0 MB, jogo 19,6 MB. O pacote **não** leva o Studio nem a mídia dos outros jogos.

**Limites ditos.** (1) O pacote pede **Node instalado** na máquina de quem joga, só para servir os
arquivos — abrir `index.html` por `file://` não funciona porque a página pede `/assets/...` pela raiz
e o jogo é buscado por `fetch`. (2) `audio/`, `art/`, `brand/` do motor e o `jogo.freedom.json`
inteiro ainda não são cortados por projeto: isso é o **corte por projeto** (também chamado de **corte
fino por jogo**), decisão adiada do criador (linha B2) — o que o termo quer dizer, com os números do
jogo da ilha, está em `docs/EXPORT.md` ("O 'corte fino por jogo': o que é"). (3) Desktop (Steam etc.)
não é este item: o F1 é o web, por decisão do criador.

**Suíte 1051/1051, `tsc` limpo.** Próximo do lote: F2 (guia para agentes; MCP segue adiado). O toque no
celular saiu da fila em 02/01/2027 — o jogo do criador é para PC (ver a nota no fim da tabela do lote F).

### 02/01/2027 (26) — Fase 0: os documentos deixam de mandar abrir página que não existe

**O buraco que a fase tapou:** o motor tem duas páginas hoje — `index.html` (o Studio) e `play.html`
(o jogo) —, mas sete trechos de documento ainda mandavam abrir `studio.html`, `effects.html`,
`projects.html` ou `sprites.html`, páginas apagadas quando as abas viraram Studio. Um leitor (ou uma
IA) que seguisse o guia batia em porta fechada. A ficha P110 do planejamento do jogo pedia isso e
também "decidir o destino do runtime antigo (game.ts, sem uso)": o runtime antigo **já tinha sido
apagado em 01/01** (decisão 1; era o `game.ts` do Phaser, ~700 linhas), e o `game.ts` que existe hoje
é o núcleo vivo do motor — 55 arquivos o citam, 45 são testes, e a simulação do Studio
(`packages/studio/sim-view.ts`) roda em cima dele. Não havia nada a decidir.

**Feito (só texto; nenhuma linha de código):**
- `README.md`: os três links mortos viraram Studio (`index.html`) e jogo (`play.html`), com a frase de
  que só existem essas duas páginas; a linha de projetos/módulos diz o que existe hoje (o projeto
  começa e é inspecionado no Studio, `npm run modules -- <projeto.freedom.json>` mostra o que liga e o
  que fica fora); a de sprites aponta a aba do Studio; "Abra **Efeitos e áudio**" virou "a aba
  **Efeitos** do Studio".
- `AGENTS.md` e `.agents/skills/freedom-effects/SKILL.md`: o "estúdio /effects.html" virou a aba
  Efeitos do Studio, sem página separada.
- `.agents/skills/freedom-sprites/SKILL.md` e `docs/SPRITE_STUDIO.md`: o estúdio visual de sprites é
  Personagens → Imagem e quadros (avançado) → Ferramenta completa de recorte, dentro do Studio.
- Ficaram como estão, porque são história e não ponteiro: `docs/VALIDATION.md` (9 menções antigas de
  validação), `docs/PERFORMANCE.md` (diz que os scripts que abriam essas páginas foram aposentados em
  31/12) e o diário deste roteiro.
- F2 do roadmap e decisão 3 do §5: o criador confirmou em 02/01 **adiar o MCP** (fase 11) até depois
  da comparação de tokens/fatura com DeepSeek/Cline — a CLI já serve o agente sozinha e o MCP não
  encurta o que a IA lê. Segue pendente em F2 só a primeira metade: o guia curto de entrada
  (`llms.txt`) reusando a CLI.

**Conferência:** `git grep` das cinco páginas antigas fora de `.md` só acha `tests/engine-boundary.test.ts`
(o teste que proíbe `.github` e `tools` de citá-las); nenhum teste, ferramenta ou código depende
dessas menções. `npx tsc --noEmit` 0 erros, `npm run validate` ok, `npm run build` verde, suíte
completa **993/993 verde**. O que ainda falta do "motor otimizado para IA" não é do motor: a
comparação de tokens/fatura com DeepSeek/Cline, que é do criador.


### 02/01/2027 — Fase 3 (primeiro passo): a janela de inventário vira dado

Fecha a investigação pedida pela missão (o diagnóstico de 01/01 sobre `uiOf`) e entrega o primeiro
pedaço real do editor universal de interfaces: uma janela com **itens à esquerda, detalhe à
direita, filtros no topo e botão de descarte** montada só com comandos de tela, sobre o inventário
de verdade.

**O diagnóstico, confirmado e corrigido.** `uiOf` (`packages/core/ui.ts`) descartava calado a tela
chamada `inventory`, o componente `inventory` e todo botão que apontasse para ela. O motivo era
real — a janela que o jogador usa mora no HUD do jogo (`game-hud.ts`), e o componente declarativo
só desenhava uma grade chapada de espaços. Agora `uiOf` devolve o que foi escrito: o componente
cresceu em vez de continuar escondido. O HUD do jogo **não** foi tocado.

**O que entrou**

- `packages/core/ui.ts`: componentes `list` (linhas de uma fonte real, `bind:'inventory'`),
  `filters` (abas por categoria com contagem), `detail` (a linha escolhida) e a ação de botão
  `discard` (`of`, `ask`); o validador acusa `Lista inexistente em <tela>: <id>` e
  `Filtro repetido em <id>`. Categorias lidas de `ITEM_CATEGORIES` (`core/storage.ts`).
- `packages/core/ui-window.ts` (novo, dado puro): `planWindow(screen, data, state)` devolve
  listas, filtros, detalhes e botões (com `why` quando o descarte é recusado), mais
  `discardBlock`, `unknownItems`, `selectedRow`.
- `packages/core/storage.ts`: `discard(store, economy, from, moves)` e
  `keptCount(store, economy, group)` — a última de um grupo `keep` não é descartada, como já era
  ao vender; tudo ou nada; sem dinheiro de volta.
- `packages/runtime-phaser/ui.ts` + `ui.css`: o renderizador desenha as peças pelo plano e devolve
  `select`, `filter` e `plan()` (clique e teste no mesmo caminho). Rótulos das abas passam pelo
  `translate` da localização.
- `packages/studio/ui-view.ts`: prévia com o catálogo real do projeto e itens de exemplo; o modo
  avançado cria lista, filtros, detalhe e botão descartar.
- `packages/core/ui-fit.ts`: lista, filtros e detalhe têm medida própria na conferência “cabe na
  tela?”.
- `tools/ui.ts` (`npm run ui`): `show`, `check`, comandos com **ensaio por padrão**, diff compacto,
  `--apply` só depois de validar (arquivo temporário + renomear), backup em `backups/ui-…json` e
  `--restore` que volta ao estado exato; saídas 0/1/2/3.
- Catálogo: capacidade `ui-window` (parcial) com intenções PT/EN. Docs: `docs/UI-WINDOW.md`.

**Testes:** `tests/ui-window.test.ts` 6/6 e `tests/ui-cli.test.ts` 3/3 (novos), mais
`tests/ui.test.ts`, `tests/ui-fit.test.ts`, `tests/window-fit.test.ts`, `tests/menus-mockup.test.ts`,
`tests/hud-icons.test.ts` e `tests/engine-boundary.test.ts` verdes (22/22 no conjunto de interface).
`npx tsc --noEmit` limpo.

**Lacunas (ditas, não disfarçadas):** a janela por dados ainda não é usada pelo HUD do jogo; a
confirmação do descarte (`ask`) não está ligada ao popup; sem foco por teclado, rolagem
virtualizada, arrastar-e-soltar, layout aninhado, breakpoints nem tema por janela; a conferência
visual nas três resoluções (captura + relatório de diferença) e o teste de regressão em fixture
quebrada ainda não foram feitos.

**Próximo passo:** decidir se a janela por dados substitui a janela escrita à mão no jogo (ela tem
presentes, vender, pegar na mão e colocar no chão) e, em paralelo, ligar a confirmação do descarte
e o foco por teclado.

### 02/01/2027 (2) — Fase 3, segundo passo: quantidade e o que só o jogo sabe (a troca foi aprovada)

O criador decidiu que **a janela de inventário do jogo passa a ser montada por dados**. Antes de
trocar, o modelo precisou expressar o que a janela real tem, para a troca não tirar nada do jogador:

- `detail` com `amount:true` — o passo de quantidade (− `3` +); o número é limitado ao que a pilha
  tem, nunca zero (`amountOf`), e é ele que o descarte usa.
- Ação de botão `host` — `{kind:'host', do:'sell'|'gift'|'take'|'place'|'open', of, ask?}`: só o
  jogo sabe se pode agora, e responde por botão (`HostAnswers`) via `planWindow(…, host)`; sem
  resposta o botão fica apagado com a dica dita. Quem age continua sendo o jogo.
- Renderizador (`runtime-phaser/ui.ts`): `amount(lista, n)` e `host(respostas)` além de `select` e
  `filter`; `.ui-amount`/`.ui-step` no `ui.css`.
- `tests/ui-window.test.ts` 7/7 (novo teste da quantidade e da ação de hospedeiro, com o teste
  negativo do botão sem resposta e da referência quebrada). `tests/ui-cli.test.ts` 3/3,
  `tests/ui.test.ts` e `tests/ui-fit.test.ts` verdes; `npx tsc --noEmit` limpo.
- Docs: `docs/UI-WINDOW.md` (seção “Quantidade e o que só o jogo sabe”) e a capacidade `ui-window`
  atualizada.

**O que ficou para o bloco seguinte:** ligar `inventory()` do `game-hud.ts` ao renderizador de
telas. Hoje a janela do jogo é desenhada à mão (classes `gh-*`) e tem bolsas de morador, presentes
com dinheiro, itens da casa e “Usado em”. A troca pede rodar o jogo e comparar as fotos antes e
depois — o visual da janela é o que o jogador vê.



### 02/01/2027 (35) — Lote F fechado: o guia para outra IA (F2) e a régua de fabricar jogo (F3)

**F2 — o guia (`llms.txt`).** O arquivo já existia (outra sessão, "entrada curta"); ficou com o que
faltava para um agente de fora trabalhar sozinho: os **quatro passos do primeiro dia** (ver o mundo,
consultar uma capacidade, testar, gerar o build), a lista do que **fabrica jogo** por linha de comando
(`prompt`, `spec`, `genre`, `events`, `characters`, `cutscene`, `economy`, `quests`, `assets`, `lang`,
`ui`, `ui-fit`, `sim`, `balance`, `inspect`, `cost`, `bench`, `export`), o dono de cada assunto
(`docs/EXPORT.md`, `docs/BENCHMARKS.md`, `docs/PROMPT-GAME.md`, …) e a regra de não inventar: o que o
motor não faz vira **lacuna declarada**. Ficou com **76 linhas e 5 239 bytes** — dois minutos de
leitura, cobrado pelo teste (teto de 90 linhas e 6 000 bytes).

**Gate do F2 (observável).** `tests/guide.test.ts` (4 testes): (1) o guia é curto e fala dos assuntos;
(2) **todo** `npm run`, `node tools/...` e caminho citado existe de verdade (contra o `package.json` e o
disco — guia que mente reprova); (3) os passos do primeiro dia **rodam**: a consulta acha `game-export`,
o `inspect` responde, o `node --test` de um arquivo passa, e o build é cobrado como o comando do motor
(ele leva uns 22 s e roda no CI; no teste ficaria caro); (4) o guia não promete o que não existe.

**F3 — a régua de fabricar jogo.** `packages/core/creation-bench.ts` + `npm run bench`: **nove
tarefas originais e repetíveis**, cada uma medida sozinha — tempo (mediana de N rodadas), tamanho do
que saiu, **código novo**, peças reaproveitadas, erros e se o resultado fecha. As tarefas: pedido em
português → protótipo (17 passos), o mesmo pedido em inglês, ficha → jogo, molde Colônia, molde
Aventura, mudar uma regra só no dado, sete dias de jogo sem tela, conferir se as telas cabem, auditar
assets. **Cada tarefa roda duas ou mais vezes e o hash tem de bater** — tarefa que muda de resultado
não é repetível (foi por isso que o tempo de parede ficou fora do resultado da simulação).

**Medido nesta máquina (02/01, `--repeat 3`):** 62 · 37 · 9 · 7 · 6 · 6 · 123 · 6 · 4 ms — **260 ms no
total**, 172,3 KB fabricados, **0 linha de código novo**, 22 peças reaproveitadas, 0 erro, 9 de 9
fechando e repetindo. Um jogo inteiro e jogável sai em dezenas de milissegundos porque o que muda de um
jogo para outro é dado, não programa.

**O que o F3 não é (dito):** não mede tokens nem fatura (decisão adiada do criador); não é o benchmark
do agente (`freedom benchmark`, que mede contexto e leitura); e o build/exportação não entram na
bateria padrão (o build leva 22 s e roda no CI; a exportação se mede no próprio comando do F1).

**Arquivos:** `llms.txt`, `packages/core/creation-bench.ts`, `tools/bench.ts`, `docs/BENCHMARKS.md`,
`tests/guide.test.ts`, `tests/creation-bench.test.ts`; `package.json` ganhou `bench`; capacidades
`ai-guide` e `creation-benchmark` (65 capacidades: 51 prontas, 11 parciais, 3 por fazer).

**Provas:** `tests/guide.test.ts` 4/4, `tests/creation-bench.test.ts` 5/5, `tests/capabilities.test.ts`
7/7, `tests/export-game.test.ts` 4/4 — 20/20 no conjunto das frentes novas. Suíte inteira **1064
testes, 1064 passando, 0 falhas** (35,8 s); `npx tsc --noEmit` limpo.


### 02/01/2027 (36) — o "corte fino por jogo", explicado por escrito

O criador perguntou o que quer dizer **corte fino por jogo** (o termo aparecia solto no roadmap e no
documento de exportação, sempre como "decisão adiada"). A resposta ficou registrada no dono do assunto,
`docs/EXPORT.md`, na seção **"O 'corte fino por jogo': o que é"**: a pasta exportada sai completa e
jogável; o corte é a melhoria seguinte, que leva só o que **aquele** jogo usa. Com os tamanhos reais do
jogo da ilha (medidos na pasta exportada em 02/01): `audio/` do motor 3,7 MB (34 arquivos), `brand/`
0,2 MB (7), `art/` vazio, `jogo.freedom.json` 19,6 MB (personagens 9,7 · packs 5,4 · economia 2,6),
`media/<id>/` 37,0 MB e `assets/` 3,0 MB — só os dois últimos já são cortados por jogo (F1).

Dito também o que o corte **não** é (não é tirar o Studio nem a mídia dos outros jogos — já feito; não é
o pacote de desktop) e o que ele exige: build por jogo e o núcleo separado (B4), porque das 212 fontes
do pacote as opcionais pesam pouco (pesca 13,5 KB, áudio 25,5 KB) e o peso está em `core/game.ts`
(341 KB) e no renderizador (1 527 KB). Para quem joga, o ganho é pasta menor e mais rápida de copiar e
abrir — o jogo é o mesmo. O risco de cortar (deixar de fora um som que uma cena chama) é o motivo de
ficar para depois, com calma. As referências ao termo no roadmap (itens 7 das decisões adiadas, B2 e
diário do F1) e na capacidade `game-export` passaram a apontar para essa seção; o planejamento do jogo
ganhou um parágrafo em linguagem simples com os mesmos números.

**Suíte:** 1063/1064 — a única falha (`tests/engine-texts.test.ts`, "🔥 Em promoção hoje: " solto em
`runtime-phaser/game-hud.ts`) é da outra sessão, que está editando o arquivo agora (promoções e mais
vendidos no mercado); fora deste trabalho. `npx tsc --noEmit` limpo.
