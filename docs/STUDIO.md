# Estúdio FreeDOM — contrato de experiência (próxima etapa)

O criador abre um projeto, escolhe cenário, sprites, eventos ou personagens e testa o jogo. Sem linguagem de programação obrigatória. IA opera as mesmas ferramentas com comandos estruturados, sem depender de interface gráfica. O editor é uma superfície de criação, não uma IDE.

## Interface proposta
- Navegação curta: Cenários, Sprites, Personagens, Eventos, Diálogos, Testar.
- Cenário: canvas central, layers, paleta de tiles, objetos, colisões, regiões, links; propriedades do item selecionado; desfazer/refazer e prévia. Começar com ortogonal top-down; plataforma via módulo posterior.
- Sprite: importar folha, confirmar grade ou áreas detectadas, remover fundo com tolerância controlada, ancorar, revisar frame/loop, exportar PNG e manifesto. Preservar original. Aprovação artística ainda necessária quando a geração variar anatomia/pose; nunca prometer correção automática perfeita.
- Eventos: lista/timeline simples de ações existentes com busca por intenção, parâmetros visuais, preview do resultado, duplicar receita (dados, não código), salvar como modelo; ramos/condições já disponíveis no core, ainda sem editor.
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
