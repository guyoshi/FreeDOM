# Animação de personagem: estados, clipes e entrada (D2)

O personagem tem **estados** (parado, andando, trabalhando, colhendo, dormindo, comendo…) e **quatro
lados** (baixo, esquerda, direita, cima). Cada par estado+lado pode ter o **seu clipe**: os quadros
da folha, em ordem, e a velocidade.

O arquivo guarda isso dentro do modelo, em `sprite.animations`:

```json
{"id":"walk-down","frames":[0,1,2,1],"fps":8}
```

Onde o clipe não existe, o motor cai em pé: um lado sem clipe usa **o espelho** do lado oposto; um
estado sem clipe usa o parado (ou o andando, no caso de cansado). Assim uma folha só de caminhada já
funciona.

## O quadro de descanso (a pose de pé)

Num ciclo de caminhada como `[0, 1, 2, 1]`, os quadros 0 e 2 são passadas e o 1 aparece duas vezes:
é o **quadro de descanso**, o pé no chão. Quando cada quadro aparece uma vez só, o descanso é o
primeiro — a pose inicial do clipe.

Duas coisas dependem dele:

- **Parado sem clipe próprio** mostra o quadro de descanso do andando. Antes mostrava o primeiro
  quadro do ciclo — o pé no ar. É o mesmo para o export do Estúdio de sprites, que cria o parado a
  partir da caminhada.
- **Andar começa e termina nele.** O ciclo é tocado como `[1, 2, 1, 0]`: começa de pé, pisa, pisa,
  volta a ficar de pé. Parar de andar não troca de pose de repente, porque quem está parado mostra
  exatamente o quadro em que a caminhada descansa.

## Regra de entrada (a transição)

Cada estado tem uma regra: por onde ele começa quando o personagem entra nele.

| Regra | O que faz | Padrão |
|---|---|---|
| `rest` | começa no quadro de descanso do clipe | parado e andando |
| `first` | começa no primeiro quadro do clipe | os outros estados |

A regra é escrita por estado em `sprite.entry`, e o que não estiver escrito segue o padrão:

```json
"entry":{"walk":"first","idle":"rest"}
```

O `walk` com `first` volta ao comportamento antigo (começa no primeiro quadro do ciclo); `rest` é o
padrão que evita o pulo. Apagar a chave devolve o padrão.

## Studio e linha de comando (as mesmas funções puras)

No Studio, no painel do personagem, o bloco **"Quadros de cada estado (parado, andando, trabalhando…)"**
tem:

- um seletor de **estado** (os quinze, com os que ainda não têm clipe marcados como `(vazio)`);
- os quatro lados do estado escolhido: **quadros** (ex.: `0, 1, 2, 1`) e **quadros por segundo**;
- a **entrada** do estado: padrão, começa de pé (descanso) ou começa do primeiro quadro;
- **Tirar este estado do sprite**, que apaga os quatro lados de uma vez;
- a prévia acima dos controles passa a mostrar o estado escolhido, nos quatro lados.

Na linha de comando:

```
npm run characters -- projeto.json show <modelo> [--json]
npm run characters -- projeto.json clip <modelo> <estado> <baixo|esquerda|direita|cima|todas> <quadros|null> [--fps 8] [--write]
npm run characters -- projeto.json entry <modelo> <estado> <descanso|primeiro|padrao> [--write]
npm run characters -- projeto.json comandos.json [--write]
```

- O **estado** pode ser escrito como o criador lê ("trabalhando", "Trabalhando") ou pelo nome interno
  (`work`); a **direção** também ("baixo" ou `down`).
- `quadros` é uma lista separada por vírgula (`3,4,3,4`); `null` (ou `nenhum`) **tira** o clipe
  daquela direção e ela volta à queda/espelho.
- **Ensaio por padrão**: sem `--write` nada é gravado, e com `--write` o projeto inteiro passa pelo
  validador antes de tocar no arquivo.
- `show` lista, por estado com clipe, a entrada, os quadros de cada lado, o quadro de descanso e em
  que quadro o estado começa.
- Sai: 0 feito, 2 uso errado, 3 arquivo, projeto, modelo ou quadro inválido (quadro fora da folha,
  estado ou direção desconhecidos).

O formato antigo (`comandos.json`, o mesmo que a IA usa) continua igual e ganhou dois comandos:
`character.clip.remove` (tirar um clipe pelo id, ex.: `work-down`) e `character.entry`
(`{motion, mode}` com `mode` `rest`, `first` ou `null` para voltar ao padrão).

## Limites (o que ainda não faz)

- A troca de estado é feita por **quadro**, não por deslocamento: o personagem não "termina o passo"
  se for mandado parar no meio da passada — ele cai no quadro de descanso, que é o mesmo em que a
  passada descansa.
- Não há mistura de duas folhas nem troca de imagem no meio da animação (o normal map e a folha são
  do modelo inteiro).
- O desenho do mapa usa o clipe do estado com a ordem girada (`poseFrames`); efeitos de golpe
  (`work-*` com `workVisual.motion === 'strike'`) continuam usando os três primeiros quadros do clipe.

## Onde o código mora

| Arquivo | O que faz |
|---|---|
| `packages/core/animation-state.ts` | estados e rótulos, quadro de descanso, regra de entrada, ordem de tocar (dado puro, sem renderizador) |
| `packages/core/characters.ts` | esquema do sprite (com `entry`), `clipFor` (queda/espelho) e `poseOf`/`poseFrames` (com a regra de entrada) |
| `packages/core/character-editor.ts` | comandos tipados `character.clip`, `character.clip.remove`, `character.entry` |
| `packages/studio/characters-view.ts` | painel do personagem: estado, quadros, entrada, prévia do estado |
| `packages/studio/canvas.ts`, `packages/runtime-phaser/characters.ts`, `packages/studio/sim-view.ts` | o desenho usa `poseOf` + `poseFrames` (o mesmo no jogo, no Studio e no Phaser) |
| `tools/characters.ts` | a linha de comando (`show`, `clip`, `entry`) |
| `tests/animation-state.test.ts` | as provas |
