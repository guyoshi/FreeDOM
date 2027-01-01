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

## O que ainda depende do mapa ativo (a lacuna)

- **Só o mapa ativo anda.** `tick()` avança `this.sim` (o do `mapId` atual). O `Simulation` dos
  outros mapas fica parado no instantâneo guardado: necessidades, tarefas, produção, ciclos, rotina
  e crescimento não andam enquanto ninguém está lá.
- **Nada de catch-up:** ao voltar a um mapa depois de N horas, o simulado dele retoma de onde parou,
  sem simular o intervalo em que ficou inativo.
- **Inspeção só do mapa ativo:** a seção `world` mostra o mapa atual; não há lista de mapas com
  estado, último turno e contagens.
- **Viagem ainda é do jogador:** não há contrato para carga/passageiros, nem teste de não duplicar
  item ao viajar, nem de salvar no meio da viagem.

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
3. **Simulação resumida dos mapas inativos.** Em cada turno, além do mapa ativo, avançar os
   inativos em passos resumidos (mesmas regras de necessidade, produção e ciclos, sem desenhar),
   com custo limitado por turno; recurso faltando ou morador exausto param como param no ativo.
   Teste A/B com tolerância explícita e medição de 1/2/4/8 mapas e 1/10/100 dias.
4. **Viagem com carga e passageiros.** Contrato genérico (não de conteúdo): transferir, retornar,
   interrupção, destino inválido, salvar no meio; nada de item duplicado. Teste de recuperação.
5. **CLI/Agent e inspeção multi-mapa.** Seção nova com todos os mapas (id, estado, último turno,
   contagens), filtro por mapa, `step`/`replay` com a mesma semente e diagnóstico por mapa; cena
   com dois mapas rodando sem abrir os dois.
6. **Fechamento.** `npm test`, `npx tsc --noEmit`, teste de fronteira motor×jogo, testes do projeto
   da ilha; docs, `capabilities`, fichas P138/P140 no planejamento.

## Decisões já tomadas (para não refazer)

- O relógio continua **um só** (não nasce relógio por mapa): o que falta é o que anda **fora** do
  mapa ativo, não outro relógio.
- A cena de teste (`docs/TEST_SCENE.md`) é a fixture do P138: dois mapas no mesmo descritor, sem
  Chromium para a regra e com tela só para a prova visual.
- Nada de conteúdo de bioma, ilha nova ou receita: só a fundação genérica.
