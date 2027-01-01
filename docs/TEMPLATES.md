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

A meta do lote é três. Candidatos naturais, do que o motor já faz bem:

1. **Puzzle de aventura** — sala com baús, chaves e um evento de vitória, usando os eventos e a
   página de evento (sem fome nem ordens).
2. **Fazenda de venda** — plantio, colheita, estoque e loja, com moedas entrando de verdade.

Regra: só começa o segundo quando o primeiro tiver teste e doc verdes.
