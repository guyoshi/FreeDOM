# Simulação sem tela (Lote E)

O jogo roda **sem navegador**: a mesma lógica que o jogador vive — a classe `Game` do núcleo — com um
sorteio de semente conhecida, por quantos dias de jogo se quiser, e devolve o que o mundo virou num
resumo e num **hash** (impressão digital do estado). Serve para medir balanceamento, comparar
cenários e conferir regra depressa, sem abrir tela nem foto.

## Como usar

```
npm run sim -- --days 30                          # 30 dias de jogo, semente 1, modelo farm
npm run sim -- --days 30 --seed 7 --day-ms 60000  # dia de jogo mais curto: roda mais depressa
npm run sim -- --days 1 --template adventure --json
```

Opções: `--days` (dias de jogo), `--seed` (semente), `--template blank|rpg|farm|adventure`,
`--day-ms` (quanto dura um dia de jogo; o padrão é o do projeto, 24 min) e `--json`.

O que sai:

- quantos **turnos** e quanto **tempo de máquina** a simulação levou;
- o **dia, a hora, o clima e a estação** em que o mundo parou;
- a **contagem** do que interessa: gente no mapa, tarefas, obras, colheita, animais, moedas e itens;
- o **hash** do estado;
- **notas** quando algo merece aviso (bateu no teto de turnos, ninguém no mapa, zero dias pedidos).

## O que "determinístico" quer dizer aqui

1. **Mesma semente e mesma entrada → mesmo hash**, em qualquer processo. É o que o teste cobra
   rodando o comando duas vezes em processos separados.
2. O sorteio do jogo é **o que o `Game` recebe** (`seededRandom(seed)`), e desde o E1 ele é usado em
   tudo o que muda o mundo: quem sai do mapa, conversas (o "sorteio" da conversa), cenas do dia,
   presentes, animais que nascem com variante rara. Os **eventos** também sorteiam por ele
   (`EventPort.rand`).
3. O que ainda sorteia por `Math.random` está **declarado** em `UNSEEDED_SOURCES`
   (`core/rng.ts`): clima e relâmpago (desenho) e a tela de título (menu). Nada disso muda o estado do
   mundo na simulação.

### Dia de jogo mais curto (`--day-ms`)

O dia de jogo padrão dura 24 min de relógio (4.800 turnos de 300 ms). Para simular 30 dias depressa,
`--day-ms 60000` põe o dia em 60 s (200 turnos) **sem mudar a regra**: o mundo continua vivendo turno
a turno; só o relógio do dia anda mais rápido. O número de dias e de turnos aparece no relatório, para
ninguém confundir.

## Arquivos

| Arquivo | O que é |
|---|---|
| `packages/core/sim-runner.ts` | `runSimulation(workspace, {days, seed, dayLengthMs, save, extraTicks})` → resumo, hash e o estado inspecionado |
| `tools/sim.ts` | o comando (`npm run sim`) |
| `tests/sim-runner.test.ts` | os testes do gate do E1 |
| `packages/core/rng.ts` | o sorteio com semente e a lista declarada do que ainda não é semeado |

## Limites (ditos, não escondidos)

- A simulação **não desenha nem salva**: nada de tela, nada em disco. Salvar de verdade é outro
  caminho (o save do jogo).
- Sem `workspace.rules` a simulação não roda — é o mesmo contrato da cena sem tela.
- O hash resume **dia, hora, clima e o mundo inspecionado** (`inspectState`). Dois mundos diferentes
  podem, em tese, dar o mesmo hash (são dois hashes de 32 bits); na prática ele serve para "mudou ou
  não mudou".
- A inspeção em lote (E3) e o custo por módulo (E4) vêm depois, em cima desta base.

## Balanceamento (E2): `npm run balance`

Lê o mesmo mundo da simulação (mesma semente, mesma entrada → mesmo relatório) e responde às três
perguntas de quem ajusta números:

```
npm run balance -- --days 30 --seed 1 --day-ms 60000
npm run balance -- --days 5 --project C:\sites\FreeDOM\Projects\island-demo\island-demo.freedom.json
npm run balance -- --days 4 --seeds 1,2,3 --json
```

Opções: as mesmas do `sim` (`--days`, `--seed`, `--template`, `--day-ms`, `--json`) mais
`--project <arquivo>` (o arquivo do jogo, com as regras — o que o Studio abre) e `--seeds 1,2,3`
(várias sementes de uma vez, uma linha de leitura cada).

O que o relatório traz:

- **Tempo até desbloqueio** — a lista do que destravou, em ordem: `dia`, `minuto de jogo ativo`,
  `tipo` (marco, desbloqueio, conquista, achado) e o nome que o jogo mostra. Vem do registro que o
  próprio jogo já faz (P127).
- **Fluxo de moedas** — uma amostra por dia de jogo: quanto havia no começo do dia e quanto mudou.
  Traz saldo inicial e final, número de dias com entrada, o melhor dia e o dia da primeira moeda.
  Projeto **sem economia** diz isso em vez de mostrar zeros.
- **Gargalo** — um só veredito, na ordem do que mais segura o jogo: `calendario` (o marco já tinha as
  metas prontas e só esperava o dia), `material` (falta o quê em quantas obras), `moedas` (a
  economia existe e não andou), `seca` (muito tempo sem novidade) ou `nada`.
- **Avisos** do próprio jogo (P137: `waiting-on-calendar`, `calendar-dominated`, `longest-gap`…) e a
  **leitura** numa frase.

### O que o balanceamento ainda não vê (dito, não escondido)

- A simulação é um mundo **sem jogador apertando botões**: ninguém vende na feira nem compra na
  loja. Por isso, num projeto com economia as moedas podem ficar paradas — e o relatório diz
  `moedas 0 → 0` e aponta `moedas` como gargalo, em vez de inventar movimento.
- Os modelos prontos (`farm`, `adventure`, `blank`, `rpg`) não têm economia nem marcos, então neles a
  parte de moedas/marcos só aparece quando o modelo os tem (os testes criam marcos à mão para
  cobrir o caminho).

## Inspeção do mundo e cenários em lote (E3): `npm run inspect`

**Ler o mundo** depois de N dias, em texto curto e nomeado:

```
npm run inspect -- --days 5 --seed 1 --day-ms 60000
npm run inspect -- --days 3 --project C:\sites\FreeDOM\Projects\island-demo\island-demo.freedom.json
```

Sai, na ordem: **dia, hora, clima, estação**; **gente** (nome, id, o que está fazendo, fome, energia,
humor, se está com fome/cansado/sem onde dormir, o que carrega na mochila e o que está fazendo);
**economia** (carteira da vila com as moedas, armazém, mochila da vila — ou o aviso de que o projeto
não tem economia); **obras** (progresso, horas que faltam, construtores que faltam e o que falta de
material); **colheita**; **animais**; e os **marcos** (quantos foram, qual é o próximo e quanto de
cada meta já foi feito). Com `--json` sai a mesma coisa em dados, para o agente consumir.

**Comparar vários mundos** de uma vez:

```
npm run inspect -- --batch examples/sim/lote.json --day-ms 60000
```

O arquivo é uma lista de cenários: `{"scenarios":[{"name":"3 dias, semente 1","days":3,"seed":1}, …]}`.
O **primeiro é a base**; cada um dos outros é comparado com ele, e o relatório diz quantas diferenças
há e **onde** (`climate.day: 4 → 6`, `residents[1].x: 6 → 4`…). Cenário repetido sai como
`igual à base` — é o mesmo mundo, e o lote diz de quem ele é cópia. As medições de ritmo
(`progression.metrics`) ficam fora da comparação: são leitura do P127, não o mundo.

| Arquivo | O que é |
|---|---|
| `packages/core/sim-inspect.ts` | `inspectView(state, project)` e `inspectText(view)`: a vista nomeada e o texto |
| `packages/core/sim-batch.ts` | `runBatch(workspace, cenários)` e `diffStates(a, b)`: o lote e a comparação |
| `tools/inspect.ts` | o comando (`npm run inspect`), sozinho ou com `--batch` |
| `examples/sim/lote.json` | um lote de exemplo (base, repetido, mais dias, outra semente) |
| `tests/sim-inspect.test.ts` | os testes do gate do E3 |
