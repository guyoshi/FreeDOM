# API de autoria v0.6 — contrato para IAs e Studio

`packages/core/authoring.ts` usa Zod e as funções existentes scene-editor, events, rules e moduleCatalogue. Nenhum Phaser, DOM ou filesystem no core. Workspace schemaVersion 1 contém project, rules, recipes e modules. A API importa projetos antigos de mapa puro com regras/eventos vazios; o Studio preserva regras, eventos e módulos quando importa/exporta workspace completo. Não sobrescreve projeto existente sem ação explícita.

CLI `npm run author -- ...`:
- catalogue: schemas de criação/documento/comandos.
- create examples/demo/create-project.json: criar novo projeto 2D; 3D rejeitado.
- import caminho-do-mapa.json: obter workspace.
- inspect workspace.json: dimensões, contagens, entidades, eventos, módulos e estado de seleção.
- apply workspace.json comandos.json: dry-run atômico, retorna workspace novo, before/after, requestedModules. Não modifica fonte.
- export-project workspace.json: exporta mapa puro.
- Acrescente --output novo-arquivo.json para efetivar a escrita em destino **novo** (falha se existir). O Studio permite undo/redo e export; não escrever arquivos de terceiros em silêncio.

Comandos: project.title, scene.edit (reutiliza catálogo de comandos de cenário), module.select, recipes.replace, rules.replace. A validação de workspace valida receitas contra entidades e impede desativar Phaser/Zod/core. A lista de módulos por projeto guarda seleção recomendada, não controla tree-shaking nem inicialização do runtime. Um módulo opcional/planejado escolhido vira requested, com dependência/status/nota: IA avalia e instala pacote necessário conforme docs/MODULES.md (version pin, licença, audit, testes; não adicionar tudo). Os módulos nativos já fazem parte do Phaser. Não prometer integração apenas por instalar pacote. Perfil 3D indisponível.

Interface no Studio (`index.html`): criar, carregar, inspecionar, escolher módulos e exportar projeto; o Studio importa e exporta workspace; não há edição concorrente multiusuário. MCP futuro usa a mesma API. Próximos incrementos: controles efetivos de ativação runtime/bundle por módulo, integração mais ampla de assets ao manifesto do projeto e diff detalhado por caminho.
