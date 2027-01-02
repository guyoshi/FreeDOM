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
- O balanceamento (E2), a inspeção em lote (E3) e o custo por módulo (E4) vêm depois, em cima desta
  base.
