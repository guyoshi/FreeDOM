# Corte de árvores — teste pré-alpha da ilha

Atualize o motor, feche o Studio, execute `configurar-corte-arvores.bat`, selecione o arquivo principal `.freedom.json` do projeto e confirme. O instalador valida primeiro e faz backup em `backups/`. Não substitui árvores, mapa, personagens ou posições autorais. Inclui o módulo anterior de trabalho da ilha caso ainda esteja ausente.

## Jogar

1. Clique num habitante → **Ordem** → passe o cursor sobre uma árvore para ver **Cortar**. Clique na árvore e selecione a ação.
2. O habitante percorre o caminho existente e trabalha com machado, barra de progresso, oscilação do objeto e lascas de madeira. A árvore adulta (incluindo plantada pelo jogador) leva 16 ticks de trabalho base (~4,8 s na cadência normal, sem deslocamento); a habilidade reduz esse tempo.
3. Ao concluir, a árvore de atlas cai em direção contrária ao NPC, desaparece e deixa o toco na mesma base. O NPC recebe **8 madeiras**, animadas rumo à sua mochila. O toco permanece com colisão de base.
4. A segunda ordem é encadeada, reservada ao mesmo NPC e começa após uma breve pausa de 2 ticks. O toco exige 6 ticks de trabalho base (~1,8 s) e dá **2 madeiras**. Depois desaparece e o espaço fica livre, salvo colisões autorais independentes. Total: 10 madeiras por árvore. Tocos já existentes também rendem apenas 2.
5. Abra a ficha do NPC → **Inventário**. Madeira nunca é creditada ao jogador automaticamente. O save conserva a madeira, o toco e a continuação pendente; não duplica recompensa ao carregar. Não há exigência de equipamento, madeira persistente no chão ou regeneração espontânea nesta etapa.

## Contrato reutilizável

`Interaction.replacement` define `pack`, `prop`, `followUp`, `delayTicks` e `animation` (opcional). Requer `removes:true` e tipo `tag-`. O alvo da continuação deve possuir `interactionType` e ação válida; referências são validadas. `Game.takeUsed` instancia a substituição e encadeia uma ordem prioritária à fila do trabalhador, sem novo código por cenário. `MapChanges.addedProps` guarda a alteração no save; os objetos consumidos ficam removidos. `prop.transition` é um evento de apresentação; a animação `fall` usa a arte original e o ponto inferior de ancoragem dos props de atlas. Tiles/stamps legados também substituem o objeto e dão recompensa, mas a queda animada utiliza apenas props de atlas nesta versão. `workVisual.reaction:shake` movimenta o alvo enquanto o NPC trabalha. O tempo da animação visual é independente dos ticks de simulação.

Configuração autoral em `examples/island/apply-woodcutting.ts`, sprites em `examples/island/wood-art/art.json`. Machado até 26×26px, lascas até 24×24px, madeira 32×25px num ícone 36×36px; o toco reaproveita a arte base existente, 33×27px com âncora inferior de um tile de 48px. A animação usa as poses normais dos NPCs com ferramenta sobreposta (não são spritesheets novos dos três personagens).

Teste: `node --test tests/woodcutting.test.ts` (seleção da copa, ordem reservada, queda, recompensas individuais, toco, continuação automática antes da próxima tarefa, save, colisão, árvore plantada). Pendente: inspeção visual no Windows; poses próprias, ferramenta/equipamento obrigatório, cansaço, variantes de madeira e balanceamento.
