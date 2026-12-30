# Fabricação: serraria, moinho, tear e forja

Estações de fabricação são construções (`economy.buildings`, categoria `fabricacao`) cuja arte é um
prop de pack com `interactionType: tag-<id>`; o trabalho mora no `objectType` de mesmo nome, com
interações `recipe:true`. Quem fabrica anda até a célula da frente (porta, sempre livre), vira para a
estação e trabalha ali; ingrediente faltando na mochila é buscado no armazém, como ferramenta.

## Progressão orgânica (aprovada pelo Gui em 30/12/2026)

Sem trava de nível: material que ainda não existe e gente que ainda não chegou seguram cada estação.
`minBuilders` é quantos precisam estar juntos para a obra andar; com menos, o canteiro espera sem
cobrar material. A tela de construir mostra as pessoinhas.

| Estação | Custo | Juntos | Produz | Quando |
|---|---|---|---|---|
| Serraria | 12 madeira + 4 pedra | 1 | tábua, viga | dia 2-3, 1-2 moradores |
| Moinho | 10 pedra + 6 madeira | 2 | farinha, fubá | dia 4-6, 2-3 moradores |
| Tear | 8 madeira + 4 fibra | 3 | corda, tecido | semana 1-2, 3-4 moradores |
| Forja | 15 pedra + 5 barra-ferro + 5 carvão | 3 | barra de ferro, ferramenta de ferro, conserto | semana 2-3, 4-6 moradores |

Pegada pela arte real (tile 48): serraria 4x1, moinho, tear e forja 3x1. Só a linha da base bloqueia, desenho sobe acima do
plano, porta na frente do meio livre. `buildingArtProblems` recusa arte fora dessa escala.

## Artes do jogo

As artes moram no jogo, não na engine: repositório `guyoshi/ilha-jogo`, pasta `assets/utilidades`
(`forja.png`, `serraria.png`, `moinho.png` e `tear.png` conferidos em 30/12/2026; as quatro já importadas no projeto da ilha nesse dia). Importar como props
`forja`/`serraria`/`tear`/`moinho` no pack `utilidades`, `footprint` igual ao terreno, `solid:true`,
`collision:'base'`, `interactionType` `tag-forja`/`tag-serraria`/`tag-tear`/`tag-moinho`, e cadastrar
as quatro em `economy.buildings` com os custos e `minBuilders` acima. Não duplicar o que outra IA já
importou: conferir o projeto antes.

## Loja: ferramenta de Pedra

A Loja vende machado e picareta de Pedra (a básica; não existe de madeira) a partir do marco 2:
machado 120, picareta 150, nas ofertas de `economy.shop`. É a segunda saída anti-loop, junto do galho
e do seixo da maré. O cadeado da última picareta e do último machado (`keep`) continua valendo.
