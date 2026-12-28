# Sistema de tileset do FreeDOM

Um tileset é um **pacote**: várias imagens PNG + um arquivo manifesto
(`tileset.json`, formato `freedom-tileset` v1, código em
`packages/core/tileset-pack.ts`). Quem cria a arte — IA ou pessoa — gera as
variações, monta o manifesto uma vez, e o programa entende sozinho o que
acontece com cada tile em cada lugar. Nada de regra por cena.

## Medidas

- Tile: **48×48**. Personagem: sprite de **32×48**, ocupando 1 tile de chão.
- Tudo se mede pelo personagem: porta e toca/caverna têm abertura de
  1 tile de largura × 1 de altura; árvore grande tem copa de ~2×3 tiles com
  tronco colidindo em 1 tile; placa ~1×1,5 tile.

## Materiais (terreno pintável)

Grama, areia, caminho, água, pedra etc. são **materiais**, não tiles soltos.

- Cada material tem **47 variantes** (blob): centro, bordas dos 4 lados,
  cantos internos e externos. O motor olha os 8 vizinhos e escolhe a
  variante; desenhar livremente resolve junções e separações sozinho.
- `priority`: quem desenha por cima na fronteira (caminho sobre grama,
  areia sobre água com espuma, grama sobre terra).
- `frames`/`fps`: terreno animado (água, espuma) cicla quadros depois das
  47 variantes.
- `blocked`/`slow`: colisão e lentidão do material inteiro.
- **Duas camadas:** chão (grama, areia, água) e sobre o chão (caminho, grama
  alta). `overlay: true` marca o segundo tipo (sem a marca: quem tem `on` ou
  id `caminho`/`path`). A borracha tira só a camada de cima; o que está por
  cima decide a colisão (caminho sobre água vira travessia).

## Props (objetos sem fundo)

Árvore, placa, arbusto, pedra, cogumelos, cerca, boca de caverna: PNG com
transparência, em camada própria sobre o chão.

- Retângulo em tiles dentro da imagem, âncora na base central.
- `footprint`: área de chão ocupada; `collision: base` bloqueia a metade inferior, `full` toda a área, `none` deixa passar e `pass` abre o piso por baixo. Máscaras manuais 4×4 continuam disponíveis.
- Posição: `ground` = enfeite no chão (pintado com o Pincel, sempre
  atravessável); padrão = em pé (o personagem passa por trás); `over` =
  sempre por cima. Editável no Studio, em **Comportamento**.
- Ordenado contra personagens pela linha da base (passa atrás da copa,
  na frente do tronco); `over` força sempre por cima (telhado).
- A arte é centralizada na área física do objeto, inclusive quando a copa tem
  largura par e a base largura ímpar. O ponto do personagem representa os pés
  (centro inferior); sua caixa física mede 0,44 × 0,18 tile, acima desse ponto.
  Só os pés colidem: corpo e cabeça podem sobrepor a arte do cenário e outros
  personagens. Movimento livre, caminhos de NPCs e ordenação visual usam a
  mesma referência; o save preserva a posição fracionária do jogador.
- `frames`/`fps` também valem aqui (fogueira, flores balançando).

## Caminhos em curva

Caminho, rio e estrada não são tiles: são curvas (spline) desenhadas sobre o
terreno, com textura do material recortada pela curva e largura ajustável.
Ferramenta **Caminho em curva** no editor: clicar pontos, Enter/clique duplo
fecha, Backspace tira o último ponto, Esc cancela. Junções são orgânicas
porque curvas se sobrepõem. Materiais têm fundo transparente nas bordas e
revelam o material base real por baixo, com a mesma textura.

## Como a IA monta um pacote

1. Gerar a arte no estilo aprovado: colorido, claro, minimalista, pixel art
   com textura no chão e no caminho.
2. Processar: alinhar grade, separar props com transparência, gerar as 47
   variantes de cada material a partir da textura e da borda, montar os
   quadros de animação.
3. Escrever o manifesto listando imagens, materiais e props.
4. Validar com `parsePack` — referência quebrada ou variante que não cabe
   na imagem é erro antes de entrar no projeto.

## Classificação obrigatória (quem gera o pacote preenche)

| É | Onde declarar |
|---|---|
| Chão: água, areia, grama, piso | `materials`, `overlay: false` |
| Caminho ou cobertura montável | `materials`, `overlay: true` (e `on` se cresce num chão) |
| Enfeite atravessável: flores, cogumelos | `props`, `ground: true` |
| Objeto em pé: árvore, placa, pedra | `props`, `solid: true` se bloqueia |
| Sempre por cima: telhado | `props`, `over: true` |

Entrega: `tileset.json` + PNGs (até 2 MB cada), com `src` igual ao nome do
arquivo. No Studio: **Arte → Importar pacote**, selecionando todos juntos.

## Estado

- Já existia: página PNG embutida, autotile de 4 lados (16), carimbo
  multi-tile ordenado pela base, colisão 4×4 e camada acima.
- Novo (27/12/2026): manifesto de pacote multi-imagem, 47 variantes com
  cantos, prioridade de material, animação de terreno/prop e validação.
- CRIADO, TESTAR: o **Pincel** pinta materiais e enfeites de chão; objetos em
  pé ficam no modo Objetos. Studio e jogo desenham os materiais pelo mesmo
  código (`runtime-phaser/pack-ground.ts`). Material `blocked` e objeto `solid`
  entram na colisão. Projeto com pacote não recebe a Base do FreeDOM.
- `on` no material indica o chão em que ele cresce (grama alta sobre grama).
- Primeiro pacote: Ilha (grama, caminho, areia, água animada em 4 quadros;
  árvore, placa, arbusto, pedra, flores, fogueira, toco, cogumelos, cerca),
  em `Projects/island-demo/tileset-ilha/` e embutido no projeto da ilha.
- Falta: pacote padrão para projetos novos (ainda nascem com a Base).

## Lista de tilesets na tela Arte (Estado: TESTAR)

- **Ilha_Base** (pacote `ilha`) vem com a FreeDOM: entra em todo jogo novo e não pode ser removido.
- **Importar pacote** e **Importar PNG** ficam lado a lado; o tamanho do tile é perguntado ao importar o PNG.
- Os outros tilesets saem pelo ✕. Se estiverem em uso, o Studio pede confirmação e apaga os tiles e objetos que os usam, em todos os mapas. É um passo de desfazer.
- Regra em `packages/core/tileset-remove.ts`; dados do pacote em `packages/core/island-base-pack.ts`.

## Borda orgânica (TESTAR)

Em Mundo → Terreno, ao escolher um material de chão no pincel, **Borda orgânica** troca o contorno em quadrados por uma curva. **Suavidade** regula o quanto arredonda e **Espuma na água** desenha a linha da praia no contorno que encosta na água. Vale por mapa (`scene.borders`) e muda só o desenho: a colisão continua por célula.

Vale também para os materiais de **Caminhos e coberturas** (caminho pintado, grama alta), sem espuma. Cantos e degraus viram curvas; um trecho reto continua reto.

**Pincel borda reta:** no cartão da borda, pinta as células onde o contorno fica nos quadrados; a borracha devolve a curva. Vale para qualquer terreno que passe pela célula (`scene.straight`, comando `straight.set`).

**Caminho em curva:** caminhos que se encontram se unem, e uma ponta solta afina até uma ponta arredondada, com um fade leve e alguns torrões (a não ser que encoste num caminho pintado do mesmo material).
