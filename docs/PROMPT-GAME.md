# Do pedido ao protótipo (C3)

Um pedido em português ou inglês entra; um **jogo jogável e validado** sai — com os **17 passos**
medidos, um por um, e com as **lacunas** ditas na cara. Nada aqui chama modelo de linguagem: o
pedido é lido por um vocabulário pequeno, e o resto vem do que o motor já tem (o molde de gênero do
C1 e a ficha de jogo do C2).

```bash
npm run prompt -- "Faça uma ilha onde o jogador procura uma chave para abrir o portão e pegar o tesouro"
npm run prompt -- "Make a game where the player finds a key to open the gate and grab the treasure"
npm run prompt -- "<pedido>" --out jogo.freedom.json   # grava o jogo (play.html abre)
```

O arquivo do `--out` é o mesmo que o `play.html` abre e que `freedom project validate` confere.

## Os 17 passos

| # | Passo | O que faz | Quando é "reaproveitado" |
|---:|---|---|---|
| 1 | `pedido` | lê o texto: idioma (PT/EN) e palavras | |
| 2 | `intencao` | tira os conceitos e o molde provável | |
| 3 | `capacidades` | consulta o catálogo (`findCapabilities`) | |
| 4 | `lacunas` | anota o que o pedido citou e o motor não faz | vira `gap` |
| 5 | `modulos` | escolhe os módulos do perfil 2D (`moduleGate`) | |
| 6 | `molde` | escolhe o gênero (Aventura/Colônia) ou nenhum | `skipped` sem molde |
| 7 | `ficha` | escreve a ficha (nome, tema, vida, itens/coisas se preciso) | |
| 8 | `ficha-conferida` | passa pelo schema estrito do C2 (`parseSpec`) | |
| 9 | `mapa` | `specWorkspace`: mapa, gente, coisas, receitas | |
| 10 | `pessoas` | confere jogador e moradores | |
| 11 | `coisas` | confere as coisas e ações no mapa | |
| 12 | `eventos` | confere as receitas (falas viram receita) | |
| 13 | `interface` | HUD padrão do motor | `reused` |
| 14 | `arte` | tileset base do motor | `reused` |
| 15 | `simulacao` | roda 60 turnos de verdade (`Game.tick`) | |
| 16 | `validacao` | validador único do projeto (ida e volta em JSON) | |
| 17 | `relatorio` | soma tempos, lacunas e resumo | |

Cada passo devolve `n, id, title, status (done|reused|skipped|gap), ms, detail`.

## O vocabulário (o que o pedido entende)

**Conceitos:** `chave/key`, `portao/gate`, `tesouro/treasure`, `bau/chest/caixa`, `colonia/colony/
fazenda/farm/vila/village/moradores`, `aventura/adventure`, `gruta/caverna/cave/dungeon`, `ilha/island`.

**Molde de gênero:** palavra forte vale 2 (`colonia, colony, fazenda, farm, aventura, adventure`),
palavra fraca vale 1 (`chave, key, portao, gate, tesouro, treasure, bau, chest, moradores, colher,
plantar, cozinhar, ...`); precisa de **2 pontos** para escolher. "Um baú" sozinho não puxa Aventura.

**Regras de vida ditas no pedido:** `sem fome` / `no hunger` · `sem sono` / `no sleep` ·
`sem vontade` / `no free will` / `parados`.

**Lacunas (vira `gap`, não promessa):** `combate/combat/arma/enemy/boss` · `3d` ·
`multiplayer/multijogador/online` · `corrida/racing/race`.

## Como o jogo sai

- **Com molde** (Aventura ou Colônia): a ficha só declara nome, frase e vida; o mapa, a gente, as
  coisas e as receitas vêm do molde (o que a ficha não declara fica como estava — regra do C2).
  Declarar `things` trocaria o mapa de coisas inteiro, então o pipeline não declara.
- **Sem molde** (nada reconhecido ou pedido simples): mapa limpo de grama; a ficha declara o
  jogador (`Você`) e, se o pedido citar, a corrente simples —
  `chave → baú que dá a chave → portão que exige a chave → baú do tesouro` (ou um baú que dá um
  prêmio, se o pedido só falar em baú).
- Interface e arte são as do motor: nenhuma tela ou arte nova nasce.

## Limites (declarados)

1. **O vocabulário é pequeno de propósito.** Pedido fora dele não inventa conceito: ou cai no
   mínimo (mapa limpo + jogador), ou vira lacuna.
2. **Tamanho de mapa citado no pedido não muda o molde** (a ficha apaga coisas e gente ao trocar o
   mapa — regra do C2). O molde manda no tamanho.
3. **O protótipo é o começo, não o jogo acabado:** o molde dá o laço, a ficha dá o resto declarado.
   Polimento (arte própria, UI sob medida, efeitos) é trabalho depois.
4. **Determinístico:** o mesmo pedido dá o mesmo jogo; nada aqui toca em disco sem `--out`.

## Benchmark

O `freedom benchmark` ganhou duas tarefas (mesma medida das outras: mediana de `--repeat`, bytes
de saída da ferramenta, tokens estimados por caracteres/4 — não é fatura de LLM):

| Tarefa | O que mede |
|---|---|
| `promptToPrototype` | pedido em português → protótipo jogável |
| `promptToPrototypeEn` | o mesmo pedido em inglês → protótipo jogável |

Medido nesta máquina (01/01/2027, `--repeat 3`): **19,1 ms** (PT) e **11,6 ms** (EN); saída de
~0,8 KB (o relatório sem o projeto). A saída da tarefa é `promptBrief`: passos, tempos, lacunas e
resumo — o projeto inteiro não é despejado.

Provas: `tests/prompt-game.test.ts` — 8 testes (os 17 passos na ordem; PT e EN dão o mesmo jogo; o
protótipo valida e a chave abre o portão; baú do prêmio; regras de vida; lacunas; molde pelas
palavras; CLI grava arquivo que passa no validador).
