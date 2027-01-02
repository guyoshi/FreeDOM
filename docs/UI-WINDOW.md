# Janela por dados: lista, filtros, detalhe e descarte

Frente da Fase 3 da missão AI-first (`docs/PROMPT_AI_FIRST_PRODUCAO.md`): uma janela é montada
**por dados**, sem código específico dela, em cima do inventário de verdade. O pedido que serve
de gate:

> “Crie uma janela de inventário com itens à esquerda, detalhes selecionados à direita, três
> filtros no topo e botão de descarte.”

## O diagnóstico de 01/01 e o que mudou

`packages/core/ui.ts` tinha `uiOf` assim:

```ts
ui.screens = ui.screens.filter(s => s.id !== 'inventory');
… g.widgets = g.widgets.filter(w => … w.type !== 'inventory');
```

Ou seja: a tela chamada `inventory`, o componente `inventory` e qualquer botão que apontasse
para ela eram **descartados calados** antes de chegar ao editor ou ao renderizador. O motivo era
real: a janela de inventário que o jogador usa vive (e continua vivendo) no HUD do jogo
(`packages/runtime-phaser/game-hud.ts`, `inventory()`), e o componente declarativo só sabia
desenhar uma grade chapada de espaços.

Causa do diagnóstico: um componente que não conseguia mostrar a janela era escondido em vez de
crescer. Agora `uiOf` devolve o que foi escrito (`structuredClone(project.ui ?? defaultUi())`) —
o que o autor escreveu é o que o editor mostra. O HUD do jogo não foi tocado: continua com a
janela dele.

## As peças novas (dado puro)

| componente | campos | o que faz |
| --- | --- | --- |
| `list` | `bind:'inventory'`, `visible?`, `empty?` | linhas do que o jogador tem, na ordem do catálogo; clicar escolhe |
| `filters` | `of:<id da lista>`, `tabs:[{id,label,category?}]` | abas com a contagem de cada uma; a primeira é a padrão |
| `detail` | `of:<id da lista>` | nome, quantidade (`3 unidades`) e a linha do item |
| `button` + `action:{kind:'discard', of, ask?}` | | descarta o item escolhido; só acende quando pode |

O validador (`uiSchema`) acusa referência quebrada com nome: `Lista inexistente em <tela>: <id>`
e `Filtro repetido em <id>`. Categorias vêm de `ITEM_CATEGORIES` (`core/storage.ts`), a mesma
lista do catálogo do jogo — não há segunda lista de categorias.

`core/ui-window.ts` é a conta, e é pura (sem DOM, sem guardar estado):

```ts
planWindow(screen, data, state) // {lists, filters, details, buttons}
```

- `lists[id] = {rows, selected, visible, empty}` — a escolhida nunca fica apontando para o vazio
  (some do filtro, volta para a primeira linha; lista vazia mostra o texto de `empty`);
- `filters[id] = {of, tabs:[{id,label,count,active}]}`;
- `details[id] = {of, row?, lines}` — quantidade e a descrição do item;
- `buttons[id] = {id, label, enabled, why?}` — `why` é o motivo em português, mostrado como dica.

## A regra do descarte é a do motor

`core/storage.ts` ganhou `discard(store, economy, from, moves)` e `keptCount(store, economy, group)`:

- a quantidade precisa existir (`Não há essa quantidade de <item>.`);
- **a última de um grupo `keep` fica** (`Esta é a sua última: não dá para descartar.`) — a mesma
  regra que `Game.sell` já cobrava ao vender;
- tudo ou nada: o `store` original nunca é alterado;
- não devolve dinheiro: descartar não é loja.

A tela só pergunta "pode?" (`discardBlock`), e o botão reflete a resposta. Quem tira do
inventário é o motor — a tela nunca mexe no save. Limite dito: `keptCount` conta os dois
contêineres do `store` (inventário e armazém); as mochilas dos moradores só o `Game.kept()` vê,
por isso `WindowData.kept` é preenchido por quem hospeda a janela.

## Quantidade e o que só o jogo sabe (segundo passo)

Em 02/01 o criador decidiu que **a janela do jogo passa a ser montada por dados**. A janela que o
jogador usa hoje tem mais do que a lista e o descarte — quantidade, vender, presentear, pegar na
mão, colocar no chão, ir ao armazém —, então o modelo ganhou essas duas peças antes da troca:

- **`detail` com `amount:true`** — o passo de quantidade (− `3` +) mostrado no detalhe. O número
  pedido é limitado ao que a pilha tem e nunca é zero (`amountOf`), e é ele que o descarte usa:
  descartar 3 de 3 maçãs vale; numa pilha de 2 o passo para em 2.
- **ação `host`** — `{kind:'host', do:'sell'|'gift'|'take'|'place'|'open', of, ask?}`. Só o jogo
  sabe se dá para vender (tem preço e a Loja aceita hoje), presentear (tem alguém escolhido),
  pegar na mão, colocar no chão ou abrir o armazém. A tela pergunta; o jogo responde por botão
  (`HostAnswers`, por id de componente) e continua sendo ele quem faz. **Sem resposta, o botão
  fica apagado** com a dica “O jogo ainda não respondeu por esta ação.” — nada de agir no escuro.

`planWindow(screen, data, state, host)` recebe as respostas; o renderizador expõe `amount(lista, n)`
e `host(respostas)` ao lado de `select` e `filter`. O `state.amount` é por lista e volta a 1 quando
a linha ou o filtro mudam.

**O que ainda falta para a troca no jogo (dita, não escondida):** ligar a janela do jogo
(`packages/runtime-phaser/game-hud.ts`, `inventory()`) ao renderizador de telas; hoje ela é
desenhada à mão com as classes `gh-*` e tem bolsas de morador, presentes com dinheiro, itens da
casa e “Usado em”. A troca é o próximo bloco e pede rodar o jogo e comparar as fotos, porque o
visual da janela é o que o jogador vê — nada de trocar às cegas.

## A cola do inventário (`core/inventory-window.ts`)

Dado puro, sem DOM: o que o HUD já tem vira o que a janela precisa.

- `inventoryScreen(ui)` — acha a tela declarada para o inventário pelo que ela é (tela de menu com
  uma lista e um detalhe), não pelo nome; sem tela declarada devolve `undefined` e o jogo segue
  com a janela que já tem.
- `inventoryData(store, economy)` — o `WindowData`: o que o jogador carrega, o catálogo (nome,
  categoria, preço, linha do item por `itemDescription`, grupo `keep`) e quantos de cada grupo
  guardado (`keptCount`).
- `inventoryAnswers(screen, estado, itemDaLista)` — as `HostAnswers` por botão: vender (preço e
  aceitação da Loja), presentear (há alguém escolhido), pegar na mão, colocar no chão, abrir o
  armazém. O que não vier respondido fica apagado, com a dica.

**A pergunta do descarte:** `discardAsk(data, linha, quantidade)` devolve o texto pronto
(“Jogar fora?” / “Isto joga fora 2 Maçã para sempre. Não dá para recuperar.” / “Jogar fora” /
“Deixar como está”) quando há o que perguntar, e `undefined` quando não há — nada escolhido,
quantidade zero, ou o motor já barrando (aí a janela mostra o motivo de `discardBlock` e não
pergunta nada). Falta só desenhar essa pergunta na tela.

**Guia curto de entrada para IA:** `llms.txt` na raiz do motor (o que é, três regras, o laço de
trabalho, comandos, onde mora cada verdade e o que ainda falta).

Testes em `tests/ui-window.test.ts` (9 testes). Ainda **não** está ligada no `mountHud`: falta
passar a tela declarada e o estado do jogo ao HUD e trocar `inventory()` por ela — junto com as
bolsas de morador, o presente de dinheiro e os itens da casa, que a janela por dados ainda não
expressa.

## Onde isso roda

| lugar | arquivo | o que faz |
| --- | --- | --- |
| renderizador | `packages/runtime-phaser/ui.ts` | `renderScreen` desenha as peças pelo plano e devolve `select(lista, linha)`, `filter(lista, aba)` e `plan()` — o clique e o teste usam o mesmo caminho |
| Studio | `packages/studio/ui-view.ts` (aba Telas) | prévia com o catálogo real do projeto e itens de exemplo; o modo avançado cria lista, filtros, detalhe e botão descartar |
| linha de comando | `tools/ui.ts` (`npm run ui`) | os mesmos comandos `editUi`, ensaio por padrão |
| medida | `packages/core/ui-fit.ts` | lista, filtros e detalhe têm medida própria na conferência “cabe na tela?” |

O `translate` do renderizador (localização) vale para os rótulos das abas:
`tela:<tela>:<filtro>:<aba>`.

### Linha de comando

```
node tools/ui.ts <arquivo> show [--json]        # telas, grupos e componentes
node tools/ui.ts <arquivo> check [--json]       # valida a tela do projeto
node tools/ui.ts <arquivo> <comandos.json> [--apply] [--json]
node tools/ui.ts <arquivo> --restore <backup.json>
```

- `<arquivo>` pode ser um workspace (`{project:…}`) ou um projeto solto;
- **ensaio por padrão**: sem `--apply` nada é gravado; o texto/JSON mostra o diff compacto
  (`telas novas`, `telas removidas`, `tela X: N grupos, M componentes → …`, `tema mudou`);
- `--apply` valida o arquivo inteiro (`validateWorkspace`/`validateProject`) antes de gravar, grava
  em arquivo temporário e renomeia, e guarda a tela anterior em `backups/ui-<arquivo>-<data>.json`;
- `--restore` desfaz exatamente: projeto que não tinha `ui` volta a não ter (`{ui:null}` no backup);
- sai 0 feito, 1 o validador achou problema, 2 uso errado, 3 arquivo/comando inválido.

A janela do gate, montada só com comandos (`comandos.json`):

```json
[
  {"type":"screen.put","screen":{"id":"inventario","name":"Inventário","kind":"menu","groups":[]}},
  {"type":"group.put","screen":"inventario","group":{"id":"filtros","anchor":"top","direction":"row","panel":false,"animation":{"name":"none","durationMs":0,"delayMs":0},"widgets":[
    {"id":"abas","type":"filters","of":"itens","tabs":[{"id":"tudo","label":"Tudo"},{"id":"colheita","label":"Colheita","category":"crop"},{"id":"material","label":"Material","category":"material"}]}]}},
  {"type":"group.put","screen":"inventario","group":{"id":"esquerda","anchor":"left","direction":"column","panel":true,"animation":{"name":"none","durationMs":0,"delayMs":0},"widgets":[{"id":"itens","type":"list","bind":"inventory"}]}},
  {"type":"group.put","screen":"inventario","group":{"id":"direita","anchor":"right","direction":"column","panel":true,"animation":{"name":"none","durationMs":0,"delayMs":0},"widgets":[{"id":"ficha","type":"detail","of":"itens"}]}},
  {"type":"group.put","screen":"inventario","group":{"id":"rodape","anchor":"bottom","direction":"row","panel":false,"animation":{"name":"none","durationMs":0,"delayMs":0},"widgets":[{"id":"descartar","type":"button","label":"Descartar","action":{"kind":"discard","of":"itens","ask":true}}]}}
]
```

## Testes

- `tests/ui-window.test.ts` — a janela do pedido passa no validador; referência quebrada e filtro
  repetido são recusados com nome; as linhas vêm do inventário de verdade; os três filtros contam e
  estreitam; o detalhe segue a escolhida (e não aponta para o vazio); o botão de descarte só acende
  quando pode, com a **mesma** recusa do motor; `discard` tira do inventário, não mexe em dinheiro,
  é tudo ou nada; teste negativo (sem escolha, não descarta); `uiOf` não joga mais a tela fora; a
  mesma janela montada por comandos.
- `tests/ui-cli.test.ts` — `show`/`check` não gravam; o ensaio mostra o diff e não grava; `--apply`
  grava, cria backup e `--restore` volta ao estado exato; comando ruim no meio do lote não grava
  nada; referência quebrada é recusada.
- `tests/ui.test.ts` e `tests/ui-fit.test.ts` continuam verdes (a tela padrão e a conferência de
  tamanho não mudaram de comportamento).

## Limites (só o que ainda não existe)

- A janela ainda não é usada pelo HUD do jogo: quem abre o inventário em partida é a janela escrita
  à mão. Levar a janela por dados para o jogo é o próximo passo e pede decisão (a janela real tem
  presentes, vender, pegar na mão, colocar no chão).
- `ask:true` (confirmar antes de descartar) é do hospedeiro: o renderizador entrega a ação, e a
  confirmação deve usar o popup de `core/notifications.ts` — ainda não ligada.
- Sem foco por teclado/controle nas linhas, sem rolagem virtualizada (a lista corta em `visible`),
  sem arrastar-e-soltar, sem fontes além de `inventory`, sem gráficos/mapas.
- Sem ancoragem além das nove casas da grade, sem breakpoints por tela, sem tema por janela.
- Layout aninhado (linhas/colunas dentro de um grupo) ainda não existe: o gate é atendido pelas
  nove casas (topo, esquerda, direita, rodapé).
- A conferência visual nas três resoluções (1280×720, 1920×1080, 2560×1440) com captura e relatório
  de diferença, e o teste de regressão que falha numa fixture propositalmente quebrada, ainda não
  foram feitos: hoje o que existe é a conta de tamanho (`npm run ui-fit`) e os testes de dado.
