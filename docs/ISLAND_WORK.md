# Mineração e horta da ilha — teste pré-alpha

O projeto autoral fica fora do Git em `Projects/`. Após atualizar o FreeDOM, feche o Studio, execute `configurar-trabalho-ilha.bat`, escolha o `.freedom.json` principal e confirme a prévia. O instalador preserva as cenas e habitantes, cria backup em `backups/` antes de gravar, instala o cultivo de árvores caso esteja ausente e adiciona o pacote `trabalho-ilha`. Não substitui o mapa. Rochas reconhecidas são reaproveitadas na localização original; se não existirem, coloca duas comuns e uma rara em grama livre, se houver espaço. Pode posicionar mais pelo editor. Inicie nova partida para receber as dez sementes iniciais (saves antigos não ganham novos itens iniciais).

## Jogar

- NPC → Ordem → rocha → Minerar. O NPC usa o pathfinding existente, executa a tarefa com picareta, progresso e partículas. A rocha desaparece ao terminar e os recursos seguem visualmente para o NPC; o crédito é atômico, sem objetos de loot persistentes. Rocha comum rende 10 pedras; a rara rende 10 pedras e 1 cristal azul. Veja a ficha do NPC → Inventário. Pedras são materiais, sem receitas de construção nesta fase.
- NPC → Ordem → arrastar retângulo na grama → Preparar solo. Somente espaços livres de grama são aceitos; areia, caminhos, colisões, objetos e habitantes são ignorados. Até 256 espaços por ordem; cada espaço é uma tarefa sequencial. A enxada faz uma animação de ferramenta sobre o NPC.
- Inventário do jogador → Sementes → Semente de morango → Colocar no chão. Escolha um canteiro preparado. Cada plantio gasta uma semente. Clique em uma plantação no modo Ordem → Regar ou Regar tudo (canteiro contíguo); também pode arrastar uma área que inclua várias plantas.
- A primeira rega inicia 34 ticks de crescimento (10,2 s na cadência normal). A muda jovem exige mais uma rega e 34 ticks. Chuva e tempestade substituem cada rega nas fases que ainda precisam de água; não aceleram um temporizador já iniciado. Plantas em crescimento não podem ser regadas novamente. Tempos e estágios são salvos.
- O morangueiro maduro rende 3 morangos. Clique diretamente para colher no inventário do jogador ou NPC → Ordem → Colher para receber na mochila do NPC. A colheita restaura o solo preparado, permitindo replantar. Remover planta antes da maturação também restaura o canteiro, sem devolver a semente.

## Arte e escala

Arte original aprovada, recortada com Pillow e normalizada em tile de 48px / personagem de referência 32×48px. Atlas RGBA com âncora inferior: rochas até 46×42, canteiros até 44×30, broto até 26×24, muda até 34×31, morangueiro até 40×35. Ícones centralizados em 36×36, ferramentas até 26×26. Rochas têm colisão de base; canteiros e plantas são transitáveis. A rocha rachada é usada durante a mineração comum. Restos de rocha, broto extra e arbusto colhido estão reservados no atlas para futuras configurações. Ferramentas e partículas são camadas animadas sobre os sprites dos personagens existentes, não novas poses individuais.

## Para a próxima IA

Sem nova dependência ou ação de evento: use as regras `Interaction` (`givesTo`, `workVisual.motion`, `removes`), props (`interactionType`, `workingProp`), `Economy.groundPreparation` e `Placement` (`requiresPlot`, `restorePlot`, `waitingProp`, `batchAction`, `playerAction`). O core centraliza terreno, ordens, tempo e recompensa. `Game.prepareArea`, `orderPlacement`, `batchTargets`, `orderBatch`, `playerCollect` são as operações reutilizáveis. `examples/island/apply-work.ts` é a configuração autoral do teste, `work-art/art.json` contém o atlas e ícones embutidos. Não duplicar comportamento em cenas.

Próximos passos: teste visual no Windows com o mapa real; poses próprias de ferramentas para cada personagem; equipamento exigido e durabilidade; cansaço e habilidades específicas; equilíbrio de tempo/rendimento e respawn opcional de minérios; transferência entre mochila/estoque e receitas de construção. Hoje o XP já influencia a duração através da regra geral, sem exigência de equipamento ou cansaço. A raridade é representada pelo depósito especial, não por chance aleatória da rocha comum.

Teste automatizado: `node --test tests/island-work.test.ts` (configuração idempotente, colisão, mineração, recompensa pessoal, preparo misto grama/areia, sementes, rega em lote, save, colheita por jogador e NPC).

O corte de árvores e a continuação automática no toco foram implementados como extensão em [WOODCUTTING.md](WOODCUTTING.md). Use o mesmo motor de NPCs e recompensas pessoais.

A extensão [horta de legumes e cereais](../examples/island/crop-art/README.md) configura seis cultivos usando os mesmos estágios e a mesma irrigação, incluindo ordem de colheita de trigo com foice. A rega coletiva aceita cultivos diferentes com a mesma ação em um canteiro conectado.
