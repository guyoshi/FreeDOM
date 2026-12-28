# Primeiro teste de cultivo (pré-alpha)

O núcleo de colocação é genérico: `Economy.items[].placement.stages` define
a sequência de referências de arte (pacote/prop), tipo de objeto e a interação
que inicia uma transição (`advanceOn`, `waitTicks`) ou remove (`removeOn`).
`autoAdvance` inicia a transição sozinha; `advanceOnWeather` usa o clima real da simulação.
Mapas cobertos podem definir `weatherExposed: false` para não receber rega automática.
O inventário consome um item somente depois de validar o espaço livre.
As ordens usam a fila, pathfinding, trabalho, habilidades e reservas existentes
(`Simulation.order`), sem rotinas particulares de movimento. A cada tick de
simulação há avanço dos temporizadores, inclusive em outros mapas; pausa e
menu de inventário suspendem o relógio de simulação. `GameSave.placements`
é opcional e retrocompatível para saves antigos. Os estágios e o tempo restante
são salvos com a partida. A ação `workVisual` é uma camada de ferramenta e
partículas em torno do personagem que trabalha, não um spritesheet de novas poses.

## Configurar no jogo de ilha existente

Depois de atualizar o motor, feche o Studio, execute `configurar-cultivo.bat`
e escolha o único arquivo principal `.freedom.json` do jogo. A prévia valida,
o BAT confirma a alteração, e a gravação faz backup no diretório `backups/`.
A configuração preserva mapas, habitantes, receitas, inventário inicial e
economia existentes. Adiciona somente os três itens, dois tipos de interação,
e o pacote de arte `cultivo-inicial`. Se a árvore adulta correspondente já
existir em outro tileset do jogo, a referência é reaproveitada. Caso contrário,
usa a arte adulta anteriormente aprovada, presente no próprio pacote. Se
necessário, aumenta o número de slots iniciais para os itens caberem.
Não concede sementes a saves antigos: no teste, iniciar/reiniciar uma partida.
Não aplicar automaticamente a outros jogos.

## Ciclo de teste em TESTAR e play.html

1. Abrir **Inventário → Sementes**, selecionar uma das três e **Colocar no chão**.
2. Clicar em um tile livre. A semente fica visível, e sai uma unidade do estoque.
   Água/colisão, entradas, outro item, objetos e habitantes impedem colocação.
3. Clicar em um NPC → **Ordem** → clicar na semente → **Regar** ou **Remover semente**.
4. Regar: o NPC percorre o caminho até uma célula adjacente, trabalha com o
   regador animado e ganha XP de plantar. Após concluir, esperar 34 ticks
   (10,2 s na cadência normal de 300 ms). Não é possível regar de novo enquanto
   estiver crescendo. A árvore jovem aparece e começa automaticamente o segundo período de crescimento. Chuva ou tempestade inicia a primeira rega sem uma ordem de NPC.
5. Aguardar mais 34 ticks, sem regar novamente: árvore adulta, com o sprite e
   colisão de base do prop. A remoção de semente/muda não devolve estoque.
6. Salvar: voltar ao jogo conserva colocação, tempo e ordens da partida.

Uma unidade de cada espécie (três no total): macieira, pinheiro e coqueiro.
A antiga árvore genérica recebe o nome visual proposto Carvalho (copa larga).
As sementes e mudas são novas artes originais, o regador e gotas são uma
animação de ferramenta compartilhada entre personagens. `art.json` contém
o atlas PNG e os ícones embutidos; as imagens geradas originais ficam na Library.

## Limites

O fluxo completo usa o HUD de TESTAR/play.html; o adaptador Phaser legado
game.html ainda não contém esse HUD e não é o fluxo do jogo de ilha.
Tempos, nomes, sprites e trabalhos são dados, não IDs fixos no núcleo.
Faltam colheita, estação, água como recurso, regador como item, mais poses
dedicadas para cada personagem, e teste visual no Windows.

Para o cultivo de frutas, preparo de solo e mineração, veja [ISLAND_WORK.md](ISLAND_WORK.md). O instalador dessa extensão inclui o cultivo inicial caso esteja ausente.

### Migrating an existing island project

Run `node examples/island/apply-growth-weather.ts <workspace.json>` for a dry run.
Add `--write` to apply the validated migration with a backup. This preserves existing
art, species, inventories and maps; it only updates the watering-related stages.
