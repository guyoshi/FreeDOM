# Cercas de madeira — somente arte

Kit visual original para a ilha, sem alterações de construção, custos, inventário, colisão, pathfinding ou abertura de portão. O Claudio continua responsável por essas regras.

- `cercas.png`: atlas RGBA 192 × 240, 4 colunas × 5 linhas de células de 48 × 48. Postes com 28 px de altura (personagem 48 px); todas as pontas se unem ao bloco vizinho sem espaços. Primeiros 16 quadros na ordem de máscara de 4 lados já usada por `tile.auto` no FreeDOM: norte=1, leste=2, sul=4, oeste=8. Quadro 0 = poste isolado.
- `tileset.json`: pacote FreeDOM v1 autocontido, com os quadros cadastrados como props visuais, IDs estáveis, footprint 1×1 e ordenação em pé. Intencionalmente não bloqueiam movimento, pois **a lógica de cerca pertence ao sistema em desenvolvimento**; não usar estes props decorativos como substitutos da cerca jogável.
- `encaixes.json`: mapa máscara → ID do prop para a integração. Nos índices 16 e 17 há arte opcional do portão horizontal fechado/aberto. Não há animação nem lógica do portão; o ícone também é apenas arte.
- `icone-cerca.png`: ícone RGBA de 48 × 48 para uso futuro em item/receita.
- Fonte da geração original preservada na conversa/Library de 28/12/2026; o atlas foi preparado localmente por recorte, transparência, escala e composição dos componentes.

**Uso no Studio:** Arte → Importar pacote → escolher apenas `tileset.json` (o PNG já está incorporado). Alternativamente, Sistemas → Geral → Atualizar conteúdo da ilha oferece a instalação do pacote sem colocar cercas no mapa ou sobrescrever pacote existente com mesmo ID. Guarde o projeto após confirmar. A importação não altera a cerca decorativa antiga `ilha:cerca`.

**Integração para Claudio:** usar `cercas-madeira:<id>`, a ordem de quadros do atlas ou o mapa de IDs em `encaixes.json`; a associação da máscara e estados do portão às regras de jogo é responsabilidade do seu sistema. Não há alteração no runtime.

QA: atlas e PNG têm dimensão correta; 16 máscaras e 2 estados de portão validados pelo schema e pelo importador; encaixe visual conferido localmente; nenhum teste de renderização no Windows realizado.
