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
| `milestone.<n>` | player | marco alcançado, com `minDay`, `goalsDoneDay` e `calendarWaitMs` |
| `achievement.<id>` / `discovery.<id>` | player | conquista/descoberta ganha |
| `unlock.<chave>` | player | desbloqueio concedido (`building:<id>`…) |
| `collection.<chave>` | player | primeira vez de item/receita/natureza na Coleção |
| `resident.arrived` / `resident.joined` | world | visitante chegou de barco / ficou morando |

Cada entrada: `seq, runId, day, hour, clock (HH:MM), tick, actor, who, name,
kind, label, mapId, x, y, data`.

## Instrumentação de progressão (P127, playtest)

Métricas locais de ritmo, para ajustar marcos com dado em vez de impressão.
Nada é enviado a lugar nenhum: fica no save (campo opcional `metrics`,
ausente em save antigo) e na consulta compacta.

- Consultar: `freedomProgressionMetrics()` no console, seção
  `progressionMetrics` do `freedomInspect`, ou `game.progressionMetrics()`
  no código (`packages/core/progression-metrics.ts`). É resumo, não o
  estado inteiro: coleção entra só como contagem e maior intervalo.
- **Tempo ativo**: tempo de simulação jogado (ticks × 300 ms), acumulado
  entre sessões. Pausa não conta; velocidade maior acumula mais rápido.
  Cada acontecimento guarda dia, hora do jogo e tempo ativo do momento.
- **Por marco**: dia em que os objetivos ficaram prontos, dia alcançado,
  tempo ativo até alcançar e desde o marco anterior. Objetivo pronto antes
  do dia mínimo gera `calendarWaitMs`/`calendarWaitDays` (espera só do
  calendário) e, enquanto espera, `waitingOnCalendar` com a espera até
  agora. A detecção de objetivo pronto roda no mesmo ritmo da avaliação
  de marcos: no máximo 20 ticks de atraso quando nada acontece.
- **Intervalos relevantes**: entre marco alcançado, conquista, descoberta,
  desbloqueio concedido e morador que ficou — maior intervalo, média,
  mediana, últimos 10 e `sinceLastMs` (tempo sem objetivo novo até agora).
  Primeira vez na Coleção é contada à parte, para item comum não esconder
  um trecho longo sem objetivo de verdade.
- **Moradores**: chegada de barco (com repetições) e quando ficou, com o
  tempo ativo entre chegar e ficar. Quem já morava no começo é `initial`.
- **Experiência por atividade**: XP e contagem por tipo de trabalho, do
  contador que já existia (`credit` em `progress.ts`), mais nível/XP total.
- Save antigo sem `metrics` carrega como sempre e a consulta diz
  `partial: true`: o passado é desconhecido, não zero, e nada é inventado
  para trás. Campo quebrado também não impede carregar: recomeça parcial.
- **Leitura de balanceamento** (`balance` na mesma consulta,
  `progressionBalanceReport` em `packages/core/progression-metrics.ts`):
  transforma o resumo nos poucos pontos que merecem olhar — espera só de
  calendário acontecendo agora ou dominando o trecho de um marco, seca
  atual ou maior intervalo sem objetivo relevante novo, trecho de marco
  muito mais lento que a mediana, coleção parada, morador demorando a
  ficar ou esperando, XP concentrado numa atividade, e amostra curta ou
  parcial dita como tal. Os limiares usados voltam na própria leitura
  (`thresholds`, padrão: seca de 30 min, calendário ≥ 50% do trecho,
  XP ≥ 70% numa atividade, amostra curta abaixo de 20 min) e são
  configuráveis na função. É leitura descritiva de um save só: aponta
  onde olhar, não é veredito e não reajusta dia, meta nem recompensa —
  decisão de balanceamento continua pedindo mais de uma sessão.
  Ação de DEV que pula marco ou aprende tudo não carimba ritmo.
- **Retrato do momento** (`snapshot` na mesma consulta,
  `progressionSnapshot` em `packages/core/milestones.ts`): os denominadores
  que o resumo de tempos não conhece — marcos alcançados de quantos,
  conquistas e descobertas ganhas de quantas —, o próximo marco com cada
  objetivo em tenho/meta (e se já espera só o calendário) e as até 5
  conquistas/descobertas não ganhas mais perto de sair, com o que falta em
  cada uma. Entrada secreta nunca aparece, nem pelo id, e o futuro
  preparado (praça, porto, ilhas) entra só como contagem de
  planejado/preparado/estacionado, sem nome e sem liberar nada. É leitura:
  não ganha, não reajusta e não aparece para o jogador.

## Peso

Só mudança de atividade entra, nada por frame. Teto de 20.000 entradas por
run (as mais antigas caem, contadas em `summary.dropped`). Dados são
limpos/limitados (sem imagem, sem segredo) antes de gravar.

## Exemplo

```json
{"seq":3,"runId":"island-demo-2026-12-30T12-20-00-000Z","day":1,"hour":8.5,"clock":"08:30","tick":42,"actor":"resident","who":"mira","name":"Mira","kind":"resident.activity","label":"Pescando","mapId":"ilha-192","x":90,"y":140}
```
