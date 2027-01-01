# Templates de gênero — um jogo inteiro para começar

Um **template de gênero** é um jogo completo e jogável de um gênero, em dados puros. Ele nasce do
mesmo criador de projeto do Studio (`createWorkspace`) e sai como um workspace válido: um arquivo
`.freedom.json` que o `play.html` abre e que `freedom project validate` confere. Nada no template
depende de um jogo específico: usa o tileset base do motor, itens e nomes genéricos.

Já existem os **pontos de partida** do Studio (`packages/core/new-game.ts`: em branco, RPG, fazenda
e vida, aventura) — são mapas com dois personagens e um baú, para começar do zero. O template de
gênero é o passo seguinte: um jogo que já tem laço, necessidades, itens e objetivo de brincar.

## O primeiro: Colônia (`colonia`)

Um pedaço de chão, dois moradores e um laço simples: colher, comer, descansar, fabricar e dar
ordens.

| O que | Como |
|---|---|
| Mapa | 20×12, tileset base: grama, caminho de terra e uma lagoa no canto (água não se pisa) |
| Você | personagem `voce`, na grama ao noroeste |
| Moradores | `bia` (fala ao ser clicada) e `teo`, os dois passeiam sozinhos |
| Moitas de erva | `colher` dá 2 ervas; `mastigar` restaura a comida na hora, sem bolsa |
| Rocha | `quebrar` dá 1 pedra |
| Fogueira | `descansar` devolve a energia; `ferver` (2 ervas) vira comida |
| Bancada | `fazer-cesta` (3 ervas + 1 pedra) vira uma cesta, que vai para o estoque da colônia |
| Fome e sono | energia e comida caem sozinhas; o cansaço leva à fogueira, a fome leva a colher e comer |
| Itens | erva (comida e matéria-prima), pedra, cesta; moeda concha |

O que o motor faz sozinho, com as regras do template:

- **Cansaço** (`needs.energy`): abaixo do limite, o morador para o que faz e vai descansar na
  fogueira (`needs.rest`), depois volta.
- **Fome** (`needs.food`): o morador procura um objeto que dê comida — a moita — colhe, e come da
  própria bolsa (`freeBagFood`), porque a erva é comida de verdade (`eat` no item).
- **Ordens**: clicar num objeto manda o morador fazer aquilo; a fila tem três lugares e a tarefa
  termina sozinha.
- **Receitas**: `ferver` e `fazer-cesta` aparecem no livro de receitas e gastam os ingredientes da
  bolsa de quem faz.

## O segundo: Aventura (`aventura`)

Uma gruta de duas câmaras: na primeira estão você e o Guia; na segunda, o tesouro — **sem caminho
entre elas**. O único jeito de entrar é abrir o portão, e o portão só abre com a chave.

| O que | Como |
|---|---|
| Mapa | 16×12: duas salas de piso de tábuas cercadas de parede, o resto grama (fora de alcance) |
| Baú com bilhete | `abrir` mostra a pista: «A chave está no baú do canto sul.» |
| Baú com chave | `abrir` dá 1 chave para a bolsa |
| Portão trancado | `abrir` **exige** 1 chave (gasta a chave); abre a passagem e leva você à câmara do tesouro |
| Baú do tesouro | `abrir` dá 1 tesouro e anuncia o fim |
| Guia | morador que passeia e explica o que fazer |

Nada de fome, sono, moedas ou ordens: `attributes` vazio, `needs` ausente. É o gênero para provar
que o template serve a um jogo **sem** simulação de vida.

O que o motor faz aqui:

- **Tranca de verdade**: sem a chave na bolsa a ordem não se completa — não há efeito nenhum.
- **Efeito ao terminar**: `effectId` no objeto chama uma receita do projeto (o bilhete, a vitória, o
  fim). Quem roda a receita é a tela do jogo; o teste cobra o evento.
- **Passagem**: a receita da vitória usa `move.teleport` para pôr o jogador na câmara fechada. É o
  jeito simples de "abrir caminho" sem mexer no mapa em tempo de jogo.
- **Abrir uma vez só**: o baú e o portão usam `cooldown` longo (o mesmo truque do baú do template RPG
  do Studio). `removes` só apaga objeto de cenário marcado (`tag-`), não baú comum — por isso não é
  usado aqui.

## Como criar um jogo a partir de um gênero

```bash
npm run genre -- list
npm run genre -- show colonia
npm run genre -- new colonia "Minha Colônia" --out minha-colonia.freedom.json
```

Depois é só abrir o arquivo no `play.html` (ou conferir com
`npm run freedom -- project validate minha-colonia.freedom.json`). Sem `--out`, o comando imprime o
workspace na tela.

## Onde mora

- Regras e dados do gênero: `packages/core/genres.ts` (`genres`, `coloniaRules()`,
  `genreWorkspace(id, título, mobile?)`).
- Comando: `tools/genre.ts` (`npm run genre`).
- Teste que cobra o jogo rodando: `tests/genre-templates.test.ts` — colheita do jogador, ordem
  cumprida pelo morador, descanso e fome resolvidos sozinhos, cesta na bancada e o mesmo começo
  dando o mesmo jogo.

## Próximo gênero (um por vez)

A meta do lote é três; já existem dois (Colônia e Aventura). Falta o terceiro:

- **Fazenda de venda** — plantio, colheita, estoque e loja, com moedas entrando de verdade.

Regra: só começa o próximo quando o anterior tiver teste e doc verdes.
