# Ficha de jogo (especificação)

Um JSON curto que descreve **o jogo que você quer** e que o motor transforma num projeto jogável.
É o passo do meio entre "quero uma ilha onde se acha uma chave" e um `.freedom.json` completo: quem
escreve a ficha — uma pessoa ou um agente de IA — não precisa conhecer objeto, receita, atributo nem
tileset, só as cinco seções abaixo.

```bash
npm run spec -- schema                  # o JSON Schema da ficha (para um agente escrever certo)
npm run spec -- example --out ficha.json # uma ficha pronta, que já sai jogável
npm run spec -- check ficha.json        # confere e mostra o que vai sair
npm run spec -- build ficha.json --out jogo.freedom.json
```

O arquivo do `build` é o mesmo que o `play.html` abre e que `freedom project validate` confere.

Para ir de um **pedido em texto** (português ou inglês) direto a um jogo jogável, com os 17 passos
medidos e as lacunas do pedido: `npm run prompt -- "<pedido>" [--out jogo.freedom.json]` — ver
[PROMPT-GAME.md](PROMPT-GAME.md).

## A regra de ouro

A ficha **não monta um projeto do zero**: ela parte de um gênero pronto (campo `genre`) ou de um
mapa limpo de grama (sem `genre`), e **troca só as partes que declara**. O que ela não declara fica
como estava no gênero.

Duas conferências antes de qualquer coisa: o **schema** (Zod estrito — campo desconhecido é erro, e
o erro diz o campo: `people.0: Unrecognized key: "extra"`) e o **validador do projeto** (o mesmo do
Studio e da CLI). Ficha torta não gera jogo torto: não gera nada.

## As seções

| Seção | Para que serve |
|---|---|
| `schemaVersion` | `1` (obrigatório) |
| `name` | nome do jogo (vira o título e o id do projeto) |
| `genre` | `colonia` ou `aventura`; sem ele o jogo nasce num mapa limpo de grama |
| `about` | uma frase do que é o jogo |
| `map` | `width`, `height` e `ground` (`grass`, `wood`, `stone`) |
| `items` | os itens do jogo: `id`, `name`, `icon`, `feeds` (comida), `about` |
| `people` | quem existe: `name`, `player` (exatamente um), `says`, `roams`, `x`/`y` |
| `things` | o que dá para usar no mapa: `id`, `name`, `x`/`y` e as `actions` |
| `life` | `hunger`, `sleep`, `selfWilled` — liga ou desliga fome, sono e vontade própria |

### `things` e `actions`

Cada coisa tem de uma a quatro ações. Uma ação é o que o jogador faz nela:

```json
{ "name": "Abrir com a chave", "work": 4, "needs": { "item": "chave" }, "says": "A passagem se abre!" }
```

| Campo | O que faz |
|---|---|
| `name` | nome da ação (vira o id em minúsculas: `abrir-com-a-chave`) |
| `work` | quanto tempo leva, em turnos (padrão 3) |
| `gives` | `{"item":"chave"}` — quantos itens entrega (padrão 1) |
| `needs` | `{"item":"chave"}` — o que precisa na bolsa; **gasta** o item ao completar |
| `says` | frase mostrada quando a ação termina (vira uma receita de conversa do projeto) |
| `once` | `true` (padrão) abre uma vez só; `false` pode repetir sem espera |

Se `x`/`y` ficarem de fora, o motor escolhe um lugar livre de pé — ninguém nasce em cima de parede
nem de outra coisa. `x` e `y` andam juntos: os dois ou nenhum.

### `people`

O jogador é o personagem com `"player": true` (exatamente um). Quem tem `says` ganha uma conversa;
quem tem `roams` (1 a 6) passeia sozinho em volta de onde nasceu. Com um gênero de base, o jogador e
os primeiros moradores **herdam os ids do gênero** (as receitas dele continuam ligadas ao seu
personagem renomeado) — é o que mantém, por exemplo, a vitória da gruta apontando para você.

### `life`

- `hunger: false` → o atributo de comida para de cair: ninguém sente fome.
- `sleep: false` → o cansaço para de cair: ninguém precisa dormir.
- `selfWilled: false` → os moradores não tomam mais iniciativa sozinhos.

## Exemplo inteiro (do zero, sem gênero)

```json
{
  "schemaVersion": 1,
  "name": "Ilha das Conchas",
  "about": "Achar a chave, abrir o portão e pegar o baú.",
  "map": { "width": 14, "height": 10, "ground": "grass" },
  "items": [
    { "id": "chave", "name": "Chave", "icon": "🔓", "about": "Abre o portão." },
    { "id": "tesouro", "name": "Tesouro", "icon": "🏆" }
  ],
  "people": [
    { "name": "Você", "player": true },
    { "name": "Bino", "says": "A chave está no baú.", "roams": 2 }
  ],
  "things": [
    { "id": "bau-chave", "name": "Baú velho", "actions": [{ "name": "Abrir", "work": 3, "gives": { "item": "chave" } }] },
    { "id": "portao", "name": "Portão", "actions": [{ "name": "Abrir com a chave", "work": 4, "needs": { "item": "chave" }, "says": "A passagem se abre!" }] },
    { "id": "bau-tesouro", "name": "Baú do fundo", "actions": [{ "name": "Abrir", "work": 3, "gives": { "item": "tesouro" }, "says": "Você achou o tesouro!" }] }
  ]
}
```

## Erros que a ficha dá (e por que)

| Mensagem | O que fazer |
|---|---|
| `people.0: Unrecognized key: "extra"` | campo que não existe: tire ou corrija o nome |
| `A ficha precisa de exatamente um jogador` | marque um `player: true` (e só um) |
| `O item pao diz feeds, mas este jogo não tem fome` | use um gênero com fome ou tire o `feeds` |
| `A coisa bau fala do item nada, que não está na lista de itens` | declare o item em `items` (ou use um do gênero) |
| `A coisa bau está fora do mapa (99,99)` | a posição não cabe no mapa: reduza ou aumente o `map` |
| `Dois personagens com o mesmo id` | dois nomes viram o mesmo id: mude um deles |

## Limites desta primeira versão (ditos na cara)

- `icon` de item é obrigatório: o motor não inventa desenho.
- A ficha não cria receitas de fabricação nem efeitos de atributo; para isso, use o gênero como base
  ou edite o projeto depois.
- Trocar o `mapa` limpa o que estava nele (paredes, objetos e gente): declare a `people` e as
  `things` de novo.
- `life` desliga a queda do atributo; não remove o atributo (as ações que o usam continuam válidas).

## Onde isso vive

- `packages/core/game-spec.ts` — schema, conversor (`specWorkspace`), exemplo e resumo.
- `tools/spec.ts` — a linha de comando (`npm run spec`).
- `tests/game-spec.test.ts` — 6 testes: schema estrito, ficha do gênero, ficha do zero jogada de
  verdade, `life`, erros e CLI.
- `docs/TEMPLATES.md` — os gêneros em que uma ficha pode se apoiar.
