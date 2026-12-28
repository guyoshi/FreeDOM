# Horta da ilha — sprites individuais

Arte original: seis cultivos, cada um com semente, broto, planta madura e produto individual. A foice foi criada no mesmo estilo. As folhas originais são preservadas no material da geração; os arquivos aqui são derivados locais RGBA com fundo transparente. `manifest.json` identifica os arquivos e IDs estáveis; `atlas.png` e `art.json` carregam as plantas no editor e no jogo. Itens e sementes têm canvas 36×36; plantas 48×48 com âncora inferior e dimensões proporcionais; foice de trabalho até 26×26. O substrato de semente plantada e solo regado é o mesmo que já existe para morango, evitando duplicação visual.

| Pasta | Semente | Produto | Rendimento por canteiro |
|---|---|---|---:|
| `trigo/` | `seed-wheat` | `wheat` | 4 |
| `cenoura/` | `seed-carrot` | `carrot` | 3 |
| `batata/` | `seed-potato` | `potato` | 2 |
| `tomate/` | `seed-tomato` | `tomato` | 3 |
| `alface/` | `seed-lettuce` | `lettuce` | 1 |
| `milho/` | `seed-corn` | `corn` | 2 |

Cada pasta contém `semente.png`, `broto.png`, `maduro.png`, `colheita.png`. `ferramentas/foice.png` é o ícone e `foice-trabalho.png` a ferramenta para a ação. Os PNGs são individuais, não recortes que dependem do jogo. O atlas é uma cópia agrupada para o motor.

## Instalar no jogo existente

Fechar Studio, fazer Pull e executar `configurar-horta.bat`. Escolher o arquivo `.freedom.json` do projeto. O instalador exige o sistema de horta/morango anterior, faz prévia, pede confirmação, cria backup e copia arquivos individuais para `assets/horta/`. Não sobrescreve arte local diferente nem altera o mapa. Mantém IDs, preços, estoque inicial existente e efeitos alimentares. Acrescenta 5 sementes iniciais por espécie ausente e 1 foice se não houver configuração anterior; saves existentes não recebem automaticamente os novos itens.

## Jogar

Prepare solo na grama com enxada; plante uma semente por canteiro pelo inventário do jogador. Regue duas vezes com o NPC, aguardando os mesmos intervalos de crescimento do morango (34 ticks por etapa no padrão). Plantas vizinhas de espécies diferentes com a mesma ação de regar podem ser irrigadas juntas; solo de areia não é aceito. A planta madura rende o número de unidades da tabela. Cenoura, batata, tomate, alface e milho são colhidos à mão pelo jogador ou NPC; trigo é colhido pelo NPC com a foice na mochila. A ferramenta é reutilizável e não é consumida; se faltar, o NPC pede-a. Todo produto colhido por NPC vai para sua mochila. O solo retorna ao estado preparado após colheita. Os produtos novos não ganham preços, efeitos alimentares ou receitas automaticamente.

`examples/island/apply-crops.ts` importa o pacote e configura `placement.stages`, reutilizando as interações de preparo e rega existentes; cada colheita é uma interação de dados com seu rendimento. `rules.tools['colher-trigo']='foice'` usa o sistema de ferramentas existente. Não há novo sistema de simulação. Testes: `node --test tests/crops.test.ts` (IDs, arte, crescimento, rega mista, ferramenta, persistência, rendimento e cópia segura). Pendente confirmação visual no Windows com a ilha real.
