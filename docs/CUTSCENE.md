# Cutscene com linha do tempo (D3)

Uma cutscene é uma **sequência com hora marcada**: fala, câmera, espera e efeito, em ordem. Ela é
guardada como uma **receita de evento** (`recipes`), com a marca `skippable: true`, então roda no jogo
com o **mesmo executor** de qualquer evento e o jogador pode **pular** — o botão "Pular" que já
existe aparece na tela e o que a cena já escreveu (variáveis) fica.

## As quatro marcas

| Marca | O que o jogador vê | Vira o passo de evento |
|---|---|---|
| **Fala** | quem fala e o texto (a fala pode ficar presa a um personagem do mapa) | `dialogue.show` |
| **Câmera** | a câmera vai até um personagem, com zoom e duração | `camera.focus` |
| **Espera** | o tempo passa em silêncio | `wait` |
| **Efeito** | tremor, clarão, escurecer, clarear | `camera.shake`, `camera.flash`, `transition.fade` |

A receita nova já começa com as **barras de cinema** ligadas (`cutscene.set`) — o modo cinema esconde
o HUD e sobe as barras; ele termina sozinho quando o evento acaba. Esse passo não é uma marca: fica
fora da linha do tempo.

O tempo total da linha do tempo soma as esperas, as durações de câmera e as dos efeitos; **a fala não
conta**, porque ela espera o jogador.

## No Studio (aba Cinema)

- **Lista** das cutscenes à esquerda, com **Nova cutscene** (id já conferido, ex.: `cena`, `cena-2`).
- Cada marca aparece como um cartão com **Subir**, **Descer** e **Remover**; os campos se editam no
  lugar (quem fala e o texto; em quem a câmera foca, zoom e duração; segundos da espera; tipo de
  efeito, duração, força do tremor ou cor do clarão/escurecer).
- A caixa **"O jogador pode pular (aparece Pular)"** liga e desliga a marca `skippable`.
- Embaixo, **Adicionar**: Fala, Câmera, Espera, Efeito (nascem com valores sensatos e já válidos).
- O cabeçalho diz quantas marcas há e o tempo aproximado.

Tudo é feito sobre as funções puras de `packages/core/cutscene.ts`, as mesmas da linha de comando.

## Na linha de comando

```
npm run cutscene -- list <ws>
npm run cutscene -- show <ws> <id> [--json]
npm run cutscene -- new <ws> <id> [--apply]
npm run cutscene -- add <ws> <id> fala <quem> "<texto>" [--entity <id>] [--apply]
npm run cutscene -- add <ws> <id> camara <entidade> [--zoom 1.5] [--ms 800] [--apply]
npm run cutscene -- add <ws> <id> espera <segundos> [--apply]
npm run cutscene -- add <ws> <id> efeito <shake|flash|fade-out|fade-in> [--ms 400] [--intensidade 0.01] [--cor #ffffff] [--apply]
npm run cutscene -- move <ws> <id> <de> <para> [--apply]
npm run cutscene -- remove <ws> <id> <posição> [--apply]
npm run cutscene -- skippable <ws> <id> on|off [--apply]
npm run cutscene -- check <ws>
```

- O **tipo** de marca aceita o nome em português ("câmera", "espera") ou o interno (`camara`, `efeito`).
- **Ensaio por padrão**: sem `--apply` nada é gravado. Com `--apply`, o workspace inteiro passa pelo
  validador antes (entidade que não existe, zoom fora de 1–3 ou efeito desconhecido não entram).
- `show` mostra a linha do tempo com o texto de cada marca e o tempo aproximado; `--json` devolve as
  marcas para outra ferramenta ler.
- `check` acusa cutscene com marcas e sem a marca de pulável, evento pulável sem marcas, e workspace
  inválido. Sai 1 quando há problema.
- Códigos: 0 feito, 1 `check` com problema, 2 uso errado, 3 arquivo, workspace ou cutscene inválido.

## Rodar no jogo e pular

- Para tocar: chame o evento pelo id (passo **Chamar evento**, na aba Eventos) ou ponha num gatilho de
  área. Como é receita comum, também vale `event.call`, `event.if` e os temporizadores.
- **Pular**: com `skippable: true`, o jogo oferece "Pular" durante a cena; o evento termina como
  `skipped`, o palco é avisado para limpar a tela (barras e HUD voltam) e as variáveis já escritas
  ficam. Sem a marca, não há Pular e só o cancelamento normal interrompe.
- O teste `tests/cutscene.test.ts` roda a cena com o mesmo `EventRunner` do jogo: confere a ordem
  (barras → fala → câmera → espera → tremor), o pulo no meio da espera e o corte sem marca.

## Limites (o que ainda não faz)

- A linha do tempo é **sequencial**: não há passos em paralelo (duas coisas ao mesmo tempo), nem
  ramificação ("se o jogador escolheu A…"). Para isso, use a aba Eventos com `event.if`/`event.branch`
  chamando cutscenes menores.
- Só as quatro marcas: animação de personagem, som e troca de mapa ainda se põem na aba Eventos.
- Não há prévia da cena dentro do Studio (o rodar é no jogo); a mão é `Testar`/`▶ Play`.
- Cutscene não pode ser **efeito inicial do mapa**: o validador só aceita efeitos de apresentação
  nesse lugar; use um gatilho de área.

## Onde o código mora

| Arquivo | O que faz |
|---|---|
| `packages/core/cutscene.ts` | marcas (esquema e texto), marca → passo de evento e volta, linha do tempo lida da receita, entrar/mover/tirar marca, pulável |
| `tools/cutscene.ts` | a linha de comando (`list`, `show`, `new`, `add`, `move`, `remove`, `skippable`, `check`) |
| `packages/studio/cinema-view.ts` | a aba Cinema: lista, cartões das marcas, adicionar e "pode pular" |
| `tests/cutscene.test.ts` | as provas (marca ↔ passo, linha do tempo, execução e pulo, CLI) |
