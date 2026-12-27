# Estúdio FreeDOM — estado e contrato de experiência

## Implementado (etapas 5–8, CRIADO; TESTAR no Windows e em uso real)
`npm run dev` e abrir `/studio.html`. Um documento (projeto, regras, eventos, módulos) com desfazer/refazer, salvamento no navegador, importação e exportação.

- Início: novo jogo top-down por modelo (Em branco, RPG, Fazenda e vida, Aventura).
- Mundo: vários mapas e passagens; camadas Chão, Detalhes, Acima; pincel, preencher, autotile (bloco 4×4, bits N=1, L=2, S=4, O=8), carimbo com linha de base (Y-sort), colisão em quartos de tile, personagens, objetos, regiões, iluminação; zoom (botões ou Ctrl+roda) e arrasto com o botão do meio.
- Arte e som: tilesets em várias páginas PNG/WebP (até 2 MB cada); colisão, bloqueio por lado, "sempre acima" e terreno lento por tile. Ligação para os estúdios de sprites e de efeitos/áudio (ver EFFECTS.md). Áudio de jogo ainda não é carregado no teste nem em game.html.
- Personagens e objetos: evento "ao interagir" criado e editado no próprio painel.
- História: catálogo com busca, formulários, modelos de evento, ramos, renomear com referências, prévia e "Ver no jogo".
- Sistemas: interruptores, necessidades, tipos de objeto, ações (itens, efeitos, estados, habilidade) e comportamento autônomo por formulário; JSON apenas em "Avançado".
- Testar jogo: WASD/setas (movimento livre em 8 direções), Esc abre o menu de pausa, E para interagir, ordens opcionais, indicadores de ação e progresso, save/load. `/game.html` roda o mesmo `core/game.ts` no Phaser, com câmera e efeitos reais.

Contratos: `core/tileset.ts`, `core/collision.ts` (única autoridade de colisão), `core/game.ts`, `core/rules.ts`. Save de simulação é v2; v1 é migrado na leitura. CLI: `npm run scene-edit`, `npm run simulate`.

Limites: personagens ainda são círculos (atlas de sprites não ligado a entidades); tilesets ficam embutidos no projeto como data URL e o armazenamento do navegador é da ordem de 5 MB (exportar o projeto); só o mapa em que o jogador está avança no tempo; sem localização de eventos no editor; missões, combate, economia, rotinas não existem; efeitos de áudio nos eventos ainda não tocam no jogo.

O criador abre um projeto, escolhe cenário, sprites, eventos ou personagens e testa o jogo. Sem linguagem de programação obrigatória. IA opera as mesmas ferramentas com comandos estruturados, sem depender de interface gráfica. O editor é uma superfície de criação, não uma IDE.

## Interface proposta
- Navegação curta: Cenários, Sprites, Personagens, Eventos, Diálogos, Testar.
- Cenário: canvas central, layers, paleta de tiles, objetos, colisões, regiões, links; propriedades do item selecionado; desfazer/refazer e prévia. Começar com ortogonal top-down; plataforma via módulo posterior.
- Sprite: importar folha, confirmar grade ou áreas detectadas, remover fundo com tolerância controlada, ancorar, revisar frame/loop, exportar PNG e manifesto. Preservar original. Aprovação artística ainda necessária quando a geração variar anatomia/pose; nunca prometer correção automática perfeita.
- Eventos: lista/timeline simples de ações existentes com busca por intenção, parâmetros visuais, preview do resultado, duplicar receita (dados, não código), salvar como modelo; ramos/condições com editor.
- Diálogo: falas/locutor, escolhas e ligações, localização; componente de apresentação único, sem código de tela por conversa.
- Personagens: combinar atributos/comportamentos e recursos conhecidos. Sem script individual para cada NPC.

## Exemplo de pedido à IA
"Crie uma cena em que a câmera aproxima do agricultor, ele conversa com o jogador, e depois retorna à câmera normal."
1. Consultar catálogo (npm run catalogue).
2. Criar uma receita JSON usando camera.focus, dialogue.show e camera.reset. Se uma receita equivalente existir, referenciá-la com parâmetros (subeventos por ID disponíveis; parâmetros futuros).
3. Validar referências e executar prévia. Sem gerar novo código para a cena.
4. Se o usuário pedir algo que não existe, implementar UMA ação reutilizável, documentá-la/testá-la e voltar à composição.

## API futura (não implementada)
project.inspect, scene.create, scene.paint, scene.place_entity, scene.set_collision, sprites.import, sprites.slice, sprites.clean, sprites.pack, event.search, event.create, event.validate, event.preview, dialogues.create, camera.presets, project.validate, game.test.
Cada comando expõe schema, ajuda, resultado estruturado, dry-run e alterações previstas. Editor e MCP usam a mesma API. O catálogo não deve ter ações vazias marcadas como disponíveis.

## Visual Effects Studio (aprovado)
Seções simples para iluminação, shaders, partículas, transições, clima, câmera e desempenho. Presets configuráveis por formulário derivado dos schemas; preview/reprodução sem escrever código. Ações existentes podem ser encadeadas no editor de eventos. Efeitos ainda não implementados não aparecem como ações executáveis. Detalhes e estado em LIBRARIES.md.

## Controles (Sistemas → Controles)

Jogo e eventos usam nomes de ação, nunca teclas. Cada ação aceita várias entradas (teclado, controle, mouse, botão na tela), capturadas ao apertar. Preset inicial "Top-down padrão"; conflitos são avisados. Ações criadas pelo autor executam um evento ao apertar, soltar ou segurar. "Clicar ou tocar no mapa" anda e interage em game.html. O toque aparece em telas touch ou com `game.html?touch`. No "Testar jogo" do editor valem teclado e controle; toque e clique para andar só em game.html. Dados em `project.controls` (opcional; projetos antigos usam o preset).

## Telas do jogo (aba Telas)

UI como dados em `project.ui` (opcional; sem ele vale o padrão: HUD, Pausa e Inventário). Tema (cores, cantos, letra; 3 presets), telas `hud` ou `menu`, grupos ancorados em 9 posições com animação (entrar deslizando, surgir, aparecer, pulsar, tremer) e componentes: texto (`{nome}`, `{mapa}`, `{titulo}`, `{id-da-necessidade}`), retrato, barras, inventário e botão (continuar, salvar, carregar, reiniciar, evento, abrir menu). "Abre com" liga o menu a uma ação dos controles. Pré-visualização PC e celular usa o mesmo desenho do jogo (HTML sobre o canvas, sem biblioteca de UI).

IA/CLI: `npm run ui -- projeto.json comandos.json [--write]` (`editUi` em core/ui.ts; mesma validação do editor; sem `--write` só valida). Efeito visual novo entra como componente ou animação registrada, nunca como script numa tela.

## Modelos de personagem (CRIADO, TESTAR)

Aba **Personagens e objetos → Modelos de personagem**. O modelo guarda aparência, tamanho, ponto dos pés e velocidade; cada personagem do mapa aponta para um modelo e pode ter velocidade própria. Sem modelo, continua um círculo.

- Spritesheet PNG/WebP (até 2 MB): formatos RPG Maker (3×4), LPC (9×4 ou folha universal), 4×4, outra grade, ou `sheet.png` + `sprites.json` do Estúdio de sprites (clips `walk-down`, `walk-left`, `walk-right`, `walk-up`, `idle-…`).
- Lado sem animação é espelhado do oposto. "Boneco provisório" gera uma folha de teste.
- Velocidade: jogador em blocos por segundo (correr dobra); personagens simulados andam no máximo 1 bloco por tick (~3,3/s).
- IA/CLI, mesma validação do editor: `npm run characters -- projeto.json comandos.json [--write]`. Comandos: `character.put`, `character.sheet`, `character.atlas`, `character.clip`, `character.assign`, `character.remove` (em `sheet`/`atlas`, `"file":"heroi.png"`).

Ainda não: atributos/inventário/diálogo no modelo, sons e luz por personagem. No "Testar jogo" do editor o sprite aparece parado; a animação roda em "Abrir no Phaser".

## Diálogos, popups e alertas
Prontos em todo projeto; ajuste na aba Telas (balão ou caixa, letras por segundo, posição e duração dos alertas, botões de teste).
- Fala com texto surgindo: clique ou tecla de interação completa; depois avança a página.
- Balão sobre o personagem (escolha-o no passo, ou use o nome dele em "Quem fala").
- Escolhas, popup de aviso, confirmação sim/não (cancelar = não) e alerta no topo que não pausa o jogo.
- Itens novos no inventário geram alerta automaticamente no jogo (game.html).

## Movimento, NPCs e pausa (CRIADO, TESTAR)

- Jogador: movimento livre (não preso à grade) em 8 direções, desliza em paredes; 5,5 blocos/s, ×1,8 correndo, ×0,5 em terreno lento.
- Comportamento por personagem (Personagens e objetos): parado, olhando em volta, andar ao acaso (raio), patrulhar pontos, seguir ou fugir do jogador; pausa configurável. NPCs andam de bloco em bloco, com diagonais, sem cortar quinas. Comando: `entity.behavior`.
- Jogo novo já vem com Morador (anda ao acaso, faz pergunta com escolha) e Guarda (patrulha; mapas a partir de 12×8).
- Pausa: Esc ou botão "Pausa"; as telas Pausa e Inventário são editáveis na aba Telas (abrem também com Tab/M).
