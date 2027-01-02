# Interface que se ajusta à tela (D4)

A mesma tela do jogo tem de ficar inteira em **1280×720**, **1920×1080** e **2560×1440**: sem corte,
sem sobra e sem um colchete por cima do outro. E a tela tem de **crescer junto com a janela** — num
monitor 2560 o HUD não pode continuar do tamanho de um selo.

## O que mudou no jogo

- A conta que já existia para isso (`uiScale`, em `core/display.ts`: largura ÷ 1920, mínimo 0,6) agora
  é **usada de verdade**: o renderizador (`runtime-phaser/ui.ts`) põe esse número na variável
  `--ui-zoom` da página e a atualiza quando a janela muda de tamanho.
- A folha de estilo (`runtime-phaser/ui.css`) usa `zoom:var(--ui-zoom,1)` na tela inteira
  (`.ui-screen`), então letra, margens, retrato, barras, casas de inventário e botões crescem juntos.
  Em 1280 a tela fica a 0,67; em 1920, 1; em 2560, 1,33.
- O texto tem largura de quebra fixa na conta (**340px**): `.ui-text{max-width:340px}`. Sem isso, um
  texto comprido esticava uma coluna e empurrava as outras para fora da tela.
- A caixa de fala (`dialog.ui-message`, 24px, largura `min(520px,92vw)`) ficou **como estava**: ela já
  se ajusta sozinha e tem contrato de teste próprio.

Porque o crescimento é proporcional à largura, **a proporção da tela é a mesma nos três tamanhos**: o
que não cabe em 1280 também não cabe em 1920 e em 2560 — e isso é a garantia procurada.

## A conferência ("cabe na tela?")

`core/ui-fit.ts` (dado puro) mede cada tela em cada um dos três tamanhos, com **os mesmos números do
estilo**: margem 10, buraco entre colchetes 6, intervalo do grupo 6, letra 14 (títulos 20, pequenos 11),
retrato 40, barra 54+6+90, casa de inventário 40 (intervalo 4), folga do botão 16+16, largura de quebra
340.

- As nove casas da grade são as mesmas do CSS: cada lado fica com a largura do que precisa e o meio
  com a sobra; o centro ocupa a tela toda.
- Cada grupo vira uma caixa com posição e tamanho; a conta devolve as caixas e os problemas:
  - **sobra** — o grupo é maior que a janela;
  - **cortado** — o grupo passa da borda (a tela corta o que passa, `.ui-screen{overflow:hidden}`);
  - **sobreposição** — duas caixas ficam uma sobre a outra (o grupo do meio espremido pelos lados, por
    exemplo).
- Não é medição de navegador: é a conferência que o Studio e a linha de comando usam para dizer "cabe"
  ou "não cabe" na hora de montar, com a **mesma conta** nos dois lugares.

## No Studio (aba Telas)

Debaixo da lista **Telas do projeto** aparece, para a tela aberta:

- `Cabe em 1280×720 · 1920×1080 · 2560×1440` — tudo dentro; ou
- `Não cabe: <primeiro problema>` — o que impede, com o nome do grupo e o tamanho que ele pede.

A conta usa o tema da tela (espessura da borda) e a quantidade de barras do projeto (uma por atributo).

## Na linha de comando

```
npm run ui-fit -- <arquivo.freedom.json | project.json> [--bars N] [--json]
```

- Lê um workspace do Studio (`.freedom.json`) ou um projeto solto (`project.json`), passa pelo
  validador e mede todas as telas nos três tamanhos.
- `--bars N` diz quantas barras o HUD desenha (o normal é uma por atributo do projeto).
- `--json` devolve as caixas e os problemas de cada tela e tamanho.
- Sai **0** quando tudo cabe, **1** quando algo não cabe, **2** uso errado, **3** arquivo inválido.

Exemplo (`examples/demo`):

```
Tudo cabe. 2 tela(s) × 3 tamanho(s):
Tela hud em 1280×720: cabe
Tela pause em 1280×720: cabe
...
```

## Provas

`tests/ui-fit.test.ts` (4/4):

1. a tela cresce junto com a janela — 0,67 / 1 / 1,33, com o mínimo de 0,6 — e as telas padrão (HUD e
   Pausa) cabem nos três tamanhos;
2. a tela que não cabe é acusada: 40 botões na vertical dão **sobra** em 720 de altura; três grupos
   altos em cima/meio/baixo dão **sobreposição**; e, como a proporção é a mesma, o número de problemas
   não muda entre 1280, 1920 e 2560 (em 2560 a caixa tem exatamente o dobro do tamanho);
3. o contrato do estilo e do renderizador: `zoom:var(--ui-zoom,1)` em `.ui-screen`,
   `.ui-text{max-width:340px}`, `--ui-zoom` vindo de `uiScale(window.innerWidth)`, escuta do
   `resize`, e a caixa de fala **sem** `--ui-zoom`;
4. a linha de comando: o projeto de exemplo passa (0) e `--json` traz 6 medições, `--bars oito` é uso
   errado (2), um projeto com uma tela de 40 botões sai 1 com o nome do grupo, arquivo inexistente
   sai 3.

## Limites ditos

- A conferência é **conta**, não medição de navegador: o texto é estimado por largura média de
  caractere, então uma linha muito comprida pode quebrar antes ou depois do previsto (a largura de
  quebra de 340px limita o estrago).
- O que está **fora** desta conta: as janelas do HUD do jogo (mochila, loja, pausa, configurações),
  que têm o contrato próprio de "janela inteira na tela" (`tests/window-fit.test.ts`), a tela de
  título e as caixas de fala.
- Só as três janelas que o item pede; outras proporções (4:3, celular em pé) entram pela regra
  `@container` que já existe no estilo, não por esta conta.
- O HUD do modo build/floresta (`build-hud.css`) tem a sua própria escala e não entra aqui.

## Onde o código mora

| Arquivo | O que faz |
|---|---|
| `packages/core/ui-fit.ts` | números do estilo, medida por componente/grupo/casa e a conferência (sobra, corte, sobreposição) |
| `packages/core/display.ts` | `uiScale` (largura ÷ 1920, mínimo 0,6) — agora usada pelo renderizador e pela conta |
| `packages/runtime-phaser/ui.ts` | publica `--ui-zoom` na página e acompanha o `resize` |
| `packages/runtime-phaser/ui.css` | `zoom:var(--ui-zoom,1)` na tela e a largura de quebra do texto |
| `packages/studio/ui-view.ts` | a linha "Cabe em 1280×720 · 1920×1080 · 2560×1440" na aba Telas |
| `tools/ui-fit.ts` | a linha de comando (`npm run ui-fit`) |
| `tests/ui-fit.test.ts` | as quatro provas |
