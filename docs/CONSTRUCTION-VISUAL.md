# Visual de construção

A obra usa a camada de objetos do Phaser (mesmo caminho de `WorldItem` no TESTAR e no player). O core, a ocupação, a passagem atrás do telhado, o custo, a equipe e o salvamento não mudam.

- **Escolher local:** grade discreta com contorno pontilhado e cantos visíveis, verde quando válido, vermelho quando inválido. A marcação cobre a planta completa; a colisão continua definida pelo core. O sprite real da construção é recortado do pack e aparece translúcido, alinhado à base. Se ainda não carregou, aparece a pequena placa. Cercas e caminhos usam o mesmo contorno de uma célula.
- **Obra colocada:** terreno real visível; manchas esparsas, cordas, estacas, placa de martelo e barra dourada. As pilhas pequenas aparecem depois de pagar os materiais (somente visual, não são itens no chão). Arte de canteiro específica já cadastrada em `siteImage` continua aceita como acento translúcido de terreno, sem transformar o local num tapete opaco.
- **0–25%:** demarcação e, após pagamento, materiais; **25–50%:** fundação; **50–75%:** estrutura/escoras; **75–99%:** prévia do edifício em acabamento e retirada das pilhas; **100%:** a obra deixa de emitir elementos do canteiro e o edifício pronto usa sua arte normal.
- A placa e barra permanecem visíveis mesmo sem trabalhadores. As fases vêm de `BuildSite.progress`, sem simular progresso separado. Não há animação adicional nem mudança nos arquivos de save.

`packages/runtime-phaser/construction-layout.ts` define as peças em unidades de tile, sem DOM; `construction-visual.ts` mantém pequenas texturas pixel art originais e cacheadas. Cordas, estacas, materiais, fundação e placa são peças independentes, reutilizadas em qualquer dimensão. O Canvas apenas fabrica as texturas e atende o preview do editor; durante o jogo, cada peça entra no agrupamento Phaser existente por chave estável. A pintura usa no máximo 41 variantes da barra de progresso por dimensão. A grade de plantio, decoração e seleção de ordens mantém o comportamento anterior.

Verificações automatizadas: `tests/construction-visual.test.ts` cobre as fases, materiais pagos, dimensões 1×1–8×8, quantização e integração estática do fluxo de apresentação. A aparência no jogo em execução e o desempenho no PC do criador ainda precisam de validação visual.
