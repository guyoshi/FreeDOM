# Multi-mapa (P138) — o que já existe e o que falta

Mapa de trabalho do P138 (simulação multi-mapa). A missão está em
`Projects/island-demo/docs/PROMPT_MULTIMAPA.md`. Este documento é o retrato do código hoje: o que
já é multi-mapa, o que ainda depende do mapa ativo e as fases para fechar a lacuna. Nada aqui
descreve sistema que ainda não exista.

## O que já existe (conferido no código, 01/01/2027)

- **Um relógio só, de todos os mapas.** `day` sai de `changes.day` (`get day()` em
  `packages/core/game.ts`) e `hour` é do jogo; clima, estação e lua derivam desse mesmo relógio
  (`weatherAt`, `cloudyAt`, `heatwaveAt`, `seasonOf`). Não há relógio por mapa.
- **Vários mapas no projeto:** `allMaps()` = `[project.scene, ...project.maps]`; cada mapa tem
  `links` (ligação de volta) e as suas entidades; `mapId` diz qual está ativo.
- **Um simulado por mapa:** `sims: Map<mapId, Simulation>` (`get sim()` é o do mapa ativo). O save
  guarda `sims[mapId]` (`GameSave.sims`), então o estado de cada mapa sobrevive a salvar/recarregar.
- **Viagem:** `travelTo(mapId, at?)` (público) e `travel(mapId, at)` (privado) trocam o `mapId`,
  guardam o estado dos agentes do mapa que sai (`stash()`), reconstroem o mapa de destino
  (`build(mapId, …)`) e tiram o jogador do mapa deixado (`dropPlayer(from)`), emitindo
  `map.entered`. Destino inválido é recusado, e um erro no meio devolve o `mapId` anterior.
- **Mudanças por mapa:** `changes.maps[mapId]` (obras, colheita, pintura, plantio… por mapa), com
  `planted` e `farm` carregando `mapId` em cada item.
- **Ausentes e visitas:** `away` e `visits` já existem e são salvos.

## O que ainda depende do mapa ativo (o que falta)

> As três fases acima já fecharam a maior parte da lacuna antiga (o mapa que ninguém olha agora
> anda, com teto de custo e acerto do tempo na volta). O que segue nesta lista é o que resta.

- **Inspeção só do mapa ativo:** a seção `world` mostra o mapa atual; não há lista de mapas com
  estado, último turno e contagens (fase 5).
- **Viagem ainda é do jogador:** não há contrato para carga/passageiros, nem teste de não duplicar
  item ao viajar, nem de salvar no meio da viagem (fase 4) — só o jogador viaja, e o que ele leva
  é a mochila dele.
- **O que é do jogo, e não do simulado, segue só no mapa olhado:** rotina de quem muda de mapa,
  natureza viva, pomar e colheita; os eventos dos turnos de um mapa inativo não passam pelos
  tratadores do `Game`.
- **Descarregado não anda:** um mapa que nunca foi visitado não tem simulado, então nada nele
  evolui até a primeira visita (é construído na hora, com o relógio do jogo).
- **Mais de 8 mapas inativos:** os excedentes se revezam e ficam devendo; a dívida é paga ao
  visitar, até o teto de 600 turnos.

## Fases (cada uma com teste e sem mudar regra de jogo)

1. ✅ **Fixture A/B com dois mapas (feito 01/01/2027).** `tests/multimap.test.ts`: projeto "duas
   ilhas" (praia = A, vila = B), um morador em cada, fome/energia caindo por turno, dia de 24 h em
   24 s. Medido no código de hoje, sem tela:
   - o relógio é um só — 20 turnos na praia → hora sobe; viajar para a vila não zera nem troca a
     hora; 10 turnos na vila → a mesma hora segue; salvar/recarregar guarda hora e mapa, e o save
     tem `sims` com os dois mapas (`praia`, `vila`);
   - **a lacuna, medida:** 60 turnos na praia → o simulado da vila está em **turno 0** (nunca
     andou); 60 turnos com a vila ativa → turno 60; volta para a praia, 60 turnos, volta para a
     vila → **continua 60** (não há avanço do inativo nem catch-up na volta).
   Esse segundo teste é a linha de base: quando as fases 2 e 3 entrarem, ele vira o contrário.
2. ✅ **Relógio e identidade (feito 01/01/2027).** Cada mapa tem a sua marca `lastTickOf(mapId)`: a
   hora do relógio único (`absHour` = dia×24 + hora, em `game.ts`) em que o simulado dele andou pela
   última vez. Ela anda no `tick()` do mapa ativo, nasce no instante em que se entra num mapa
   (`travel`) e vai no save (`lastTicks`, opcional); save antigo sem `lastTicks` abre igual e conta
   tudo como pisado agora, sem dívida. Testes em `tests/multimap.test.ts`: a marca do ativo segue o
   relógio e a do mapa deixado para trás fica parada; salvar/recarregar guarda as duas; save antigo
   abre sem dívida; e um objeto (o jogador, as moradoras) existe num mapa só, com ida e volta sem
   repetir id nem duplicar o jogador. **Ainda não muda o jogo:** o mapa inativo continua parado
   (a linha de base segue verdadeira) — a marca é o que a fase 3 vai ler.
3. ✅ **Simulação resumida dos mapas inativos (feito 01/01/2027).** Em `game.ts`: `idleSims()`, chamado a
   cada `tick()` depois do relógio andar, dá **um turno discreto** ao simulado de cada mapa que
   não é o ativo — as mesmas necessidades, ordens e produção, sem desenho e sem os tratadores de
   eventos do jogo. Teto de custo: até `IDLE_SIMS_PER_TICK` = **8** mapas inativos por turno (com
   até 8 mapas, todos andam 1:1 com o do jogador; acima disso eles se revezam e o que sobrou fica
   devendo na sua marca). Relógio pausado ou congelado (DEV) não deve nada: nada anda. O mapa que
   ficou devendo paga ao ser visitado: `travel()` calcula a dívida e `payCatchUp()` roda até
   `CATCHUP_PER_TICK` = **4** turnos extras por turno de jogo, com teto de `IDLE_CATCHUP_MAX` = 600.
   Um turno de jogo nunca faz mais que 8 + 1 + 4 turnos de simulação. Leitura pública para quem
   só olha: `simOf(mapId)`.
   **Medido** (fixture A/B, 300 turnos, 1 morador por mapa): 2 mapas 0,152 ms/turno; 9 mapas (8
   inativos) 0,277 ms/turno; 13 mapas (12 inativos, acima do teto) 0,348 ms/turno — e nesse caso o
   `m11` devia 100 turnos e pagou tudo em 60 turnos de jogo.
   **Provas** (`tests/multimap.test.ts`): o mapa inativo anda 60 turnos enquanto o jogador está no
   outro e está no turno certo ao voltar; a fome da Bia (vila, sem ninguém) cai **exatamente** o
   mesmo que a da Ana (praia, olhando) — tolerância zero; a Bia lixa duas tábuas na bancada com a
   vila fora da tela e a madeira é consumida; **sem madeira não sai tábua nenhuma** e a ordem fecha
   por falta de material (nada inventado); 30 turnos de jogo = 30 turnos do mapa inativo (não anda
   mais rápido que o relógio). Do lado do `Game`, o que já é por mapa continua valendo para todos
   (`advancePlacements`: crescimento de plantio; `farmTick`: bichos de fazenda). Limites conhecidos,
   anotados: `routines()` (morador que muda de mapa pela rotina), `liveNature`, o pomar e a colheita
   seguem só no mapa olhado; e os eventos dos turnos de um mapa inativo não passam pelos tratadores
   do `Game` (rendimento, coleta, conquistas).
4. **Viagem com carga e passageiros.** Contrato genérico (não de conteúdo): transferir, retornar,
   interrupção, destino inválido, salvar no meio; nada de item duplicado. Teste de recuperação.
5. ◐ **CLI/Agent e inspeção multi-mapa (em parte, 01/01/2027).** Feito: a seção `maps` da inspeção
   (`inspectState().maps`, registrada no `sim-view`) lista todos os mapas com `id`, `active`,
   `state` (`active`/`idle`/`unvisited`), `tick`, `lastTick`, `behind`, `people`, `orders`,
   `objects`, `crops`, `animals` — só leitura, sem construir mapa nem sortear nada (prova em
   `tests/multimap.test.ts`: olhar a vila não cria o simulado dela). Documentada em `docs/AGENT.md`.
   **Falta:** a cena de teste com dois mapas (o descritor ainda monta um recorte), `step`/`replay`
   por mapa e o diagnóstico por mapa no relatório do Agent.
6. **Fechamento.** `npm test`, `npx tsc --noEmit`, teste de fronteira motor×jogo, testes do projeto
   da ilha; docs, `capabilities`, fichas P138/P140 no planejamento.

## Decisões já tomadas (para não refazer)

- O relógio continua **um só** (não nasce relógio por mapa): o que falta é o que anda **fora** do
  mapa ativo, não outro relógio.
- A cena de teste (`docs/TEST_SCENE.md`) é a fixture do P138: dois mapas no mesmo descritor, sem
  Chromium para a regra e com tela só para a prova visual.
- Nada de conteúdo de bioma, ilha nova ou receita: só a fundação genérica.
