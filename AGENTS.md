# FreeDOM — regras obrigatórias para qualquer IA

## Propósito
O usuário dirige a criação; a IA programa apenas o que ainda não é possível montar com ferramentas. O criador não deve precisar escrever código. Foco humano: cenário, narrativa, eventos, arte, personagens e regras de design.

## Onde cada coisa mora (regra do criador, 29/12/2026)
Tudo do jogo fica na pasta do jogo (`Projects/<id>/`, ex.: arte, sons em `media/`, docs, o `.freedom.json`). Tudo público da engine fica no FreeDOM (`packages/`, `public/`, `docs/`). Não misturar: som/arte de um jogo específico nunca vai para `public/` da engine, e sistema reutilizável nunca nasce dentro da pasta de um jogo.

## Engine ≠ jogo (regra do criador, 31/12/2026)
O FreeDOM é a engine; um jogo (`Projects/<id>/`, repositório próprio) é quem a consome. O plano
completo (fases 0 a 7) está na ficha P110 do planejamento do jogo.
- **Do motor:** runtime Phaser, câmera, colisão, input, áudio, inventário, economia, necessidades,
  rotinas, persistência, registradores, schemas, validação, CLI de autoria, inspeção, testes,
  captura e diagnóstico — tudo genérico e reutilizável por qualquer jogo.
- **Do jogo:** identidade visual, sprites, sons, mapas, personagens, itens, receitas, gostos,
  valores, diálogos e regras particulares.
- Nenhum código do motor cita nome de jogo, importa o repositório de um jogo nem usa caminho deste
  computador. `tests/engine-boundary.test.ts` cobra isso e também que workflow/lote do CI só
  chamem ferramenta e página que existem.
- O jogo depende só da API pública: o `.freedom.json` e os módulos que ele liga. Nada de
  `if (tidepaws)` nem condição de jogo no núcleo.
- Coisa exclusiva de um jogo (item, receita, tipo de objeto, espécie de animal, fala) mora no
  projeto do jogo. Exemplo real: as ferramentas de ferro, cristal, bronze e aurora da ilha estão
  no `island-demo.freedom.json` (`economy.items`, receitas, `rules.toolLevels`); o motor só ganhou
  campos genéricos do degrau de ferramenta (`finds`, `waters`, `trash`, `spread`, `noStump`,
  `rare`, `gems`, `bonus`, `double`, `enriches`, `everlasting`).
- Falta uma capacidade? Ela entra genérica no motor (campo, parâmetro ou ação nova com catálogo,
  validação, teste e doc) — nunca uma regra particular de um jogo no núcleo.
- Mudança que quebra formato pede versão e migração explícita; o jogo atualiza de modo consciente,
  anotando o commit da engine usado e com teste de integração.
- O CI do motor roda sem nenhum jogo: `Projects/` é ignorado pelo Git e a fixture genérica é
  `examples/demo/demo.freedom.json` (gerada por `npm run author -- create
  examples/demo/create-project.json` e com duas pessoas no mapa, para o `play.html` conseguir
  começar).
- Verificação da engine: `npm test` e `npm run build` — o `tsc --noEmit` já cobre `packages/`,
  `tools/` e `tests/` (precisa de `@types/node`).

## Assinatura nos commits (regra do criador, 29/12/2026; ajustada em 30/12)
Toda IA assina o que publica no GitHub no fim da mensagem do commit com o próprio nome: este Cline assina `[Grok]`; o MUSE assina `[Oráculo]`. Assim outra IA sabe quem fez cada modificação. Autor do commit continua sendo o criador.

## Não editar arquivo por arquivo no PC em uso (regra do criador, 29/12/2026)
Cada edição direta no PC do criador reinicia o jogo dele e ele não consegue continuar. Acumular as alterações, publicar no GitHub `guyoshi/FreeDOM`, avisar o que entrou; ele faz `git pull` no PC quando quiser. Docs/dados do jogo em `Projects/` ficam na pasta do jogo quando ele pedir registro local.

## Jogos Phaser (regra do criador)
- O FreeDOM gera jogos Phaser. Tudo que o jogador vê ou ouve no jogo é programado para Phaser.
- Antes de programar, aproveitar o que o Phaser e o FreeDOM já têm (mapa, câmera, sprites, animações, partículas, tweens, filtros, diálogos); sugerir ao criador recursos do Phaser que melhorem visual e som.
- Canvas 2D é só apoio: ferramentas do editor (pintar mapa, editar sprites, miniaturas), texturas entregues ao Phaser e painéis da interface. Não criar recurso de jogo desenhado só em canvas.
- Testar no jogo (TESTAR no Studio e `play.html`), que usa a mesma tela Phaser. O que ainda falta migrar: `docs/MIGRACAO-PHASER.md`.

## Roteamento mínimo (cirúrgico, 01/01/2027)
1. Não leia o repositório inteiro. Rode `node tools/freedom.ts context <domínio> --json`
   (pesca, construção, personagens, notificações, primeiros-passos…) e abra só os arquivos/símbolos
   retornados. Para gastar menos contexto: `--compact` tira o recuo da resposta JSON (29% a 60%
   menor — é o tamanho que a IA lê de verdade) e `context <domínio> --fields path,responsibility`
   devolve só o essencial de cada arquivo, com a mesma recusa nomeada do `query --fields`.
2. Para símbolo conhecido: `code find|read|references|impact <símbolo> --json`; para arquivo grande:
   `code outline <arquivo> --json`. Referências são sintáticas/textuais, não prova semântica.
   Símbolo de milhares de linhas: `code read <símbolo> --lines A-B` lê só o pedaço pedido (linhas
   do arquivo, as mesmas de `line`/`endLine` do outline), sem gastar o teto de caracteres no
   símbolo inteiro, e `code outline <arquivo> --fields name,line` devolve o mapa só com os campos
   pedidos (mesmas recusas do `query --fields`, desconhecido em `unknownFields`). Mapa de arquivo
   grande: `--parts symbols` tira imports/exports/importers do mapa (a lista de imports costuma ser
   a parte mais gorda).
3. Para dado de projeto grande: `query <coleção> [id] --project <arquivo> --json` (lista enxuta com
   `--fields price,category` em vez da entidade inteira; campo que não existe volta em unknownFields, id
   que não existe volta com suggestions; com `--fields` a linha traz id e os campos pedidos e a origem
   (`origin`) só volta se for pedida — `--fields origin,price`; lista grande de objetos, como os
   quadros de animação do sprite ou os props do mapa, vem resumida em `_summary {length, sample}` e
   só sai inteira com `--lists full`); para alterar:
   `edit <coleção> <id> --project <arquivo> --set campo=valor --dry-run --json`, confira o diff e só então `--apply`. Valor que vem do perfil: `edit progression <caminho> --project <arquivo> --set campo=valor --dry-run --json` (ex.: `itemPrices --set maca=12`, `offers.maca --set price=12`, `buildings.casa --set hours=6`, `milestones.list.0 --set day=3`), mesmo dry-run/hash/undo, gravando só o perfil.
   Vários de uma vez, não um por um: `edit batch --project <arquivo> --ops operacoes.json --dry-run --json`
   (lista de `{"kind":"item","id":"tenda","set":{"price":700}}`, tudo-ou-nada, um undo só) e, no perfil,
   `edit progression batch --project <arquivo> --ops operacoes.json --dry-run --json`
   (lista de `{"path":"offers.maca","set":{"price":12}}`); lote misto base+perfil é recusado.
   Projeto grande já vem validado do cache local (mesmo conteúdo conferido por tamanho, data e
   hash): consulta responde em ~0,15 s em vez de ~0,3 s, e `project inspect <arquivo> --fields
   id,title,scene,recipes` traz só o que foi pedido (o resumo inteiro é quase todo a lista de
   módulos). As referências da edição (onde o id aparece) vêm resumidas quando passam de 10.
   Nunca despeje o JSON inteiro, base64 ou matriz de mapa no contexto.
4. Carregue só a skill do domínio em `.agents/skills/freedom-*/SKILL.md`. Runtime Phaser também lê
   `docs/PHASER.md`; eventos rodam `npm run catalogue`.
5. Se o comportamento existir, configure-o. Se faltar parâmetro, evolua o motor de modo compatível.
   Ação nova só com semântica nova, no catálogo único com validador, exemplo e teste.
6. Estado de uma entidade numa sessão de jogo: `agent inspect --entity <id> --json` (casa id/item/name;
   seção sem a entidade volta vazia avisada), em vez de despejar a seção inteira cortada por limite.
   Medir o fluxo: `benchmark --project <arquivo> --repeat 5 --out medicoes --json` (só leitura e
   dry-run no projeto/perfil; `--out <pasta>` salva `benchmark-<data-hora>.json` sem sobrescrever
   medição anterior, `--out <arquivo.json>` ocupado é recusado; `outputBytes` é o JSON compacto e
   `printedBytes` é o que a CLI escreve com `--json` recuado — o tamanho lido de verdade sem
   `--compact`; token estimado da ferramenta não é fatura de modelo). Comparar duas medições salvas:
   `benchmark compare <antes.json> <depois.json> --json` (só leitura, delta por tarefa/totais com
   regressão destacada, sem abrir os dois JSONs; avisa quando os dois lados não têm as mesmas tarefas).
7. Valide com `node tools/freedom.ts test affected --json` em edição pequena; suíte completa e build
   nos pontos de integração. Atualize só a fonte de verdade e declare o estado real.
Detalhe e medições: `docs/AI_WORKFLOW.md` e `docs/AGENT.md`.
8. Cena de teste isolada: `freedom scene ops` diz o que a cena sabe montar; `freedom scene plan|run|build|discard
   --project <jogo.freedom.json> --scene <cena.json>` monta um recorte do mundo, simula no Agent, fotografa e
   descarta sem tocar no projeto nem no save (`docs/TEST_SCENE.md`). Cenas prontas do Tidepaws em
   `Projects/island-demo/tests/scenes/`.

## Consulta de referências externas (01/01/2027)
Antes de inventar nova capacidade, consultar primeiro o catálogo e o contexto interno; depois o índice Phaser e a biblioteca externa:
`npm run phaser:references -- <termos> --offline` e `npm run phaser:references -- --external <termos>`.
A biblioteca curada [REFERENCIAS-EXTERNAS.md](docs/REFERENCIAS-EXTERNAS.md) aponta para fontes e licença; não autoriza copiar jogos/assets, instalar dependências ou abrir frente 3D. A [missão AI-first complementar](docs/PROMPT_AI_FIRST_PRODUCAO.md) define os gates de autoria universal, QA, efeitos, vento e fluxo de IA. Conferir o estado no roadmap e coordenar antes de mexer.

## Personagens (regra obrigatória)
Todo personagem criado ou editado por uma IA precisa sair com `profile` preenchido no projeto, sem o criador ter que pedir:
- `about`: texto único sobre quem é, o que faz, do que gosta, manias e humor. Os diálogos partem dele.
- `traits`: até 4 palavras de jeito.
- `favorite`, `liked` e `disliked`: ids que existem em `economy.items`.
Cada personagem é excêntrico e diferente dos outros (rabugento, lunático, animado…): não repetir personalidade, manias, favorito nem o que menos gosta. Catálogo e gostos: `Projects/island-demo/docs/CATALOGO.md`.

## Diálogos dos moradores: catálogo de situações (regra obrigatória, 31/12/2026)
Todo jogo com moradores que falam tem um catálogo único de situações
(`docs/dialogos/catalogo.json`, lido por `packages/core/dialogue-catalog.ts` e por
`npm run dialogues`). Nenhum texto mora no catálogo: cada situação aponta, em `source`, onde as
falas estão no projeto. Antes de escrever fala, ler o catálogo e o relatório de cobertura.
- **Morador novo:** consultar o catálogo central, preencher todas as situações obrigatórias de
  `requires: all` (e as de perfil que a ficha dele pedir) e acrescentar falas próprias — as
  conversas soltas, as perguntas, o jeito dele. Preencher é reagir à mesma situação com texto
  dele, nunca copiar o texto de outro morador. Morador novo sem o mínimo do catálogo não está
  pronto, mesmo que a fala comum o cubra.
- **Funcionalidade nova que faz alguém falar:** cadastrar a situação no catálogo (id permanente,
  gatilho, condições, mínimo, quem deve, caras, repetição, variáveis, estado) e atualizar todos os
  moradores aplicáveis na mesma entrega. Situação sem fala de quem precisa é lacuna declarada no
  relatório, não surpresa.
- **Alterar ou remover situação:** atualizar as referências e o texto dos documentos donos; não
  deixar conteúdo legado (árvore, fala de rotina, receita) que nenhuma situação reivindica. O
  validador acusa fala órfã e fala sem gatilho.
- **Ninguém está pronto com lacuna obrigatória.** `state: implemented` só vale com o mínimo
  preenchido para todos os moradores aplicáveis; o validador mede e contradiz o contrário.
- **Fala comum é rede de proteção**, nunca cobertura: o relatório continua mostrando a falta de
  cada morador.
- O estado real vem de `npm run dialogues -- check <projeto> --write <relatório.md>`; criado,
  escrito, aprovado, integrado e testado continuam sendo coisas diferentes.

### Conjunto completo de sprites de moradores (regra do criador, 30/12/2026)
Ao receber um pedido para criar um morador novo, entregar automaticamente todo o conjunto visual já existente nos moradores de referência do jogo, sem exigir pedidos separados. Conferir os PNGs/atlas e o catálogo `Projects/<id>/docs/ASSETS.md` antes de gerar. Para island-demo o conjunto mínimo inclui retrato, caminhada/parado em quatro direções, trabalho (golpe, mão vazia para ferramenta sobreposta), coleta (abaixar/levantar), dormir, comer, acenar/comemorar, sentar e tristeza/cansaço; incluir também as poses auxiliares adotadas no catálogo vigente. Entregar também retratos de diálogo em grade 3×3: neutro, feliz, eufórico, triste, irritado, preocupado, surpreso, cansado e pensativo; mesmos enquadramento, roupa e identidade do retrato-base. Preservar proporção, escala, paleta, roupa, pivô, transparência e anatomia da espécie. Trabalho, coleta, carregar, acenar e caminhada cansada devem ter poses/animações para baixo, esquerda, direita e cima, sem presumir espelhamento de visuais assimétricos. Ferramentas, itens, pratos e efeitos como Zzz são camadas reutilizáveis, não cópias para cada combinação. Arte nova só é integrada depois de validação visual e técnica e aprovação; atualizar o inventário de assets e não declarar animações integradas/testadas se apenas o PNG existir.

## Proibições arquiteturais
- Não escrever uma versão de câmera, diálogo, modal, movimentação, tarefa, evento ou transição para cada cena.
- Não usar código personalizado em um evento para contornar o catálogo. Novas capacidades entram no módulo reutilizável. Efeito visual pedido que o catálogo não faz: módulo em packages/extensions (docs/EVENTS.md, "Efeitos sob medida"), chamado por `custom.run`.
- Não duplicar comportamento entre CLI, editor, MCP e runtime.
- Não importar Phaser, DOM, armazenamento ou APIs de SO no core. Adaptadores recebem comandos e apresentam efeitos.
- Não inserir regras específicas do simulador ou do Tinkos no núcleo universal.
- Não modificar Tinkos durante a evolução do FreeDOM sem autorização explícita.
- Não sobrescrever arquivos autorais ou executar mudanças destrutivas sem preview e confirmação. Futuras ferramentas devem ter operações idempotentes, diff e undo.
- Não criar dependência de IA paga para tarefas determinísticas: tratamento de sprite, recorte, validação e build devem funcionar localmente.
- Não marcar como validado algo apenas inspecionado estaticamente.

## Contratos
IDs e versões estáveis. JSON e PNG como formatos portáveis; fontes originais preservadas. Templates e receitas referenciam IDs do catálogo. Regras de simulação independentes da apresentação; tempo de simulação e tempo de apresentação separados. Testes de equivalência para migração. Mudanças de formato exigem migração explícita.

## Bibliotecas e visuais
Logo oficial: monograma FD em docs/BRAND.md e public/brand/; abertura/carregamento e favicon usam essa fonte única (packages/brand/), sem redesenhar por tela. Consultar docs/LIBRARIES.md. Usar Zod como autoridade de schemas, gerar JSON Schema quando expuser ferramentas e não duplicar validação de estrutura. Ações visualmente parametrizadas passam pelo catálogo; preferir lighting/Filters/Particles/Tweens do Phaser 4 e somente plugins especializados quando necessário. Antes de processar sprites, preservar fontes, escolher grid ou detecção por componentes e revisar manifesto/arte. Nunca importar Three.js nesta fase.

## Autoria, módulos e versões
- Ler docs/ROADMAP.md e seguir o próximo gate; não saltar para 1.0 (0.10 e seguintes são válidas).
- Para dependências: docs/MODULES.md e .agents/skills/freedom-modules/SKILL.md; npm run modules antes de instalar. Instalar externas somente se necessário, conforme autorização do autor e política.
- Para sprites: .agents/skills/freedom-sprites/SKILL.md; diagnóstico de caminhada por direção usando preview e relatório.
- Para condições, diálogos, subeventos e estado: docs/EVENTS.md. Usar catálogo único e validação de biblioteca completa.
- Ao criar eventos, falas ou mensagens, seguir "Padrões para quem cria eventos" em docs/EVENTS.md.

## Referências Phaser atualizadas
- npm ci sincroniza skills oficiais para Codex e Claude; npm run phaser:skills manualmente. Ler phaser4-core e skills específicas.
- Antes de criar QUALQUER capacidade inédita (inclusive gêneros fora do simulador), pesquisar npm run phaser:references -- termo e docs/PHASER.md. A seleção curada não é um filtro: todo o índice é pesquisável, inclusive --all e --offset/--limit; exemplos são referência, nunca importar assets ou reproduzir jogos.
- Etapas 5–8 reservadas para outra IA; coordenar alterações concorrentes e não sobrescrever branches/arquivos alheios.

## Projetos do criador
- Pasta padrão local: `Projects/<id-do-jogo>/` dentro da pasta do FreeDOM, ignorada pelo Git (`/Projects/` no .gitignore). Jogos, assets e arquivos `.freedom.json` do criador vivem aí, nunca misturados ao código do motor nem commitados no repositório do FreeDOM.
- Arte e áudio de um jogo vão em `Projects/<id-do-jogo>/media/` (ex.: `media/art/casas/`, `media/audio/jogo/`, `media/audio/musica/`). O motor os pede em `/media/<id>/…` (`packages/runtime-phaser/game-media.ts`); o que o jogo não tem vem de `public/`. Nunca colocar em `public/` arte ou som de um jogo do criador.

- Organização da pasta do projeto (regra do criador, 28/12/2026): a raiz só tem o arquivo principal `<id>.freedom.json` e `README.md`. Backups/cópias antigas vão para `backups/`, documentos e referências para `docs/`, arte solta para `assets/`, pacotes de tileset em pasta própria (`tileset-<nome>/`). Nunca deixar vários `.freedom.json` soltos na raiz nem temporários (.crswap, .tmp); backup nasce direto em `backups/` e bagunça na raiz se organiza antes de entregar.

## Arquivos .bat e temporários (regra do criador, 29/12/2026)
- Na raiz do FreeDOM fica só `start.bat`. Todo outro `.bat` nasce em `tools/bat/` e começa com `cd /d "%~dp0..\.."`, para rodar a partir da raiz.
- `.bat` ou script de uso único: avisar o criador, ao entregar, que pode ser apagado depois de rodar. Nada temporário na raiz; backups do motor vão para `backups/` (fora do Git).

## Coleção automática (regra obrigatória)
O livro de Coleção monta o catálogo sozinho dos dados do projeto: item novo em `economy.items`, receita nova na panela/interação e peça de natureza nova no pacote entram automaticamente, sem lista manual. Ao criar conteúdo, preencher `description` com uma linha curta e a `category`/nome que classifica (docs/COLLECTION.md). Item com `piece` e peça que não é natureza ficam fora de propósito.

## Lista de assets do jogo (regra obrigatória)
Se o projeto tem `Projects/<id>/docs/ASSETS.md`, toda IA que criar, ligar no jogo, renomear, aprovar ou descartar um asset (arte, ícone, som, construção, personagem, item) atualiza esse arquivo no mesmo trabalho, inclusive o resumo. A tarefa não está concluída sem isso. Perguntas sobre "o que falta criar" são respondidas por ele, conferindo os arquivos reais.

## API de autoria e sprites v0.6
- Projetos/módulos: docs/AUTHORING.md, npm run author -- catalogue; dry-run antes de escrever. Workspace exporta mapa/eventos/regras/módulos.
- Templates/locale/presets: npm run compile:events; fonte autoral em pacote JSON, biblioteca compilada derivada.
- Sprites: docs/SPRITE_STUDIO.md, use pipeline local e QA sem duplicar processamento; importar/exportar atlas + manifesto.

## Efeitos e áudio v0.7
- Ler docs/EFFECTS.md e .agents/skills/freedom-effects/SKILL.md. Antes de programar, buscar ações existentes em npm run effects -- catalogue, npm run catalogue e presets em packages/core/effects.ts. Use Effects por cena, preloadCues para assets autorizados, receitas parametrizadas e a aba Efeitos do Studio (o estúdio de efeitos vive dentro do `index.html`, não há página separada). Não duplicar rotinas por cena. Consulte os limites de oclusão, shaders e áudio nas notas v0.8.

## Efeitos avançados v0.8
- Use daynight.set, lighting.follow, lighting.shadows, filter.set, scene.transition e audio.crossfade pelo catálogo; não desenvolver equivalentes por cena. Relógio de apresentação e mixer são compartilhados por game. Oclusores explícitos são uma camada separada de colisão. Sombras são aproximação de grade (não iluminação multilight fisicamente correta).
- Normal maps: tools/sprites/normal_map.py, editor de sprites e preloadNormalTextures. Não reconstruir imagem protegida; manter a fonte e o atlas com o mesmo layout.
- No Studio, salvar/vincular efeitos iniciais por receita; validar workspace, usar playSceneEffects após preload/interação. Transição deve ser última ação direta e apontar para cena já registrada. Não chamar runtime multi-mapas de editor de múltiplas cenas.
- Benchmark: docs/PERFORMANCE.md, tools/bat/benchmark.bat e workflow benchmark.yml. Registrar métricas medidas, não prometer FPS de hardware não testado.
