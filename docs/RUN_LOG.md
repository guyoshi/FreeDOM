# Log da run (para IA e ajustes de jogabilidade)

Cada play cria um log estruturado da sessão: o que cada morador fez e o que o
jogador fez, com dia e hora do jogo de cada coisa. Serve para uma IA (ou o
criador) revisar ritmo, IA dos moradores e jogabilidade sem jogar de novo.

## Onde consultar

- No jogo (play.html e o TESTAR do Studio, que usam a mesma tela): console do navegador
  - `freedomRunLog()` — resumo + entradas
  - `freedomRunLogJSONL()` — texto JSONL (uma linha por acontecimento)
  - `freedomDownloadRunLog()` — baixa `freedom-run-<projeto>-<data>.jsonl`
  - `freedomRunLogKey` — chave do localStorage onde a cópia é gravada ao salvar
  - Antes essas funções só existiam no runtime Phaser antigo (`runtime-phaser/game.ts`),
    que a página do jogo não usa mais; desde 31/12 elas estão em `studio/sim-view.ts`,
    junto de `freedomPerf`, e o teste `tests/run-log.test.ts` cobra que continuem lá.
- Ao salvar a partida, uma cópia JSONL vai para
  `localStorage['freedom:runlog:<id-do-projeto>']`.
- No código: `game.runLog()` (`packages/core/run-log.ts`), com
  `entries()`, `summary()`, `toJSONL()`, `toJSON()`.

## O que entra

| kind | quem | quando |
|---|---|---|
| `run.started` / `run.loaded` | world | play novo / partida carregada, com moradores |
| `resident.activity` | resident | só quando a atividade muda (label, mapa, x, y) |
| `game.*` | world | eventos da simulação (coleta, ordem pronta, nível, receita…) |
| `player.talk/give/buy/sell/rename` | player | ações do jogador |
| `player.request.deliver/refuse` | player | pedido entregue/recusado |

Cada entrada: `seq, runId, day, hour, clock (HH:MM), tick, actor, who, name,
kind, label, mapId, x, y, data`.

## Peso

Só mudança de atividade entra, nada por frame. Teto de 20.000 entradas por
run (as mais antigas caem, contadas em `summary.dropped`). Dados são
limpos/limitados (sem imagem, sem segredo) antes de gravar.

## Exemplo

```json
{"seq":3,"runId":"island-demo-2026-12-30T12-20-00-000Z","day":1,"hour":8.5,"clock":"08:30","tick":42,"actor":"resident","who":"mira","name":"Mira","kind":"resident.activity","label":"Pescando","mapId":"ilha-192","x":90,"y":140}
```
