# Economia como tela visual (D5)

Oferta, preço, custo e desbloqueio da economia num lugar só: legíveis para quem não mexe em código e
editáveis na hora, com **o mesmo validador** do resto do projeto. Antes, `Economia` aparecia em
Sistemas como "Em breve": os números viviam espalhados no arquivo do jogo e o desbloqueio era um
número solto.

## O que a tela mostra (aba Economia)

| Seção | O que aparece | O que dá para fazer |
|---|---|---|
| Moedas | nome, id e quanto o jogador começa tendo | mudar o valor inicial |
| Ofertas da loja | nome, preço e quantos vêm por compra | mudar preço e quantidade, tirar da loja, pôr um item na loja |
| Preços | preço de cada item, e os da prateleira (melhoria, rara, lua cheia) | mudar o preço (na melhoria, a escada aparece como "preços: 3 → 5") |
| Custos | o que cada obra, peça e terreno pede (`madeira:12, pedra:4`) e as horas de trabalho | reescrever os materiais |
| Desbloqueios | em que marco cada coisa abre | trocar o marco, ou "sempre" |

O **desbloqueio** aparece pelo nome do marco da Jornada — `marco 3 — «Primeiro vizinho»` — e não por
um número solto; "sempre" quer dizer disponível desde o começo.

No alto da tela ficam a contagem de cada seção e, quando alguma coisa não fecha, a lista **"O que não
fecha"**: oferta que usa item fora do catálogo, oferta repetida, custo com material que não existe,
moeda da loja fora da lista de moedas, marco além da Jornada. Um campo **Filtrar por nome** corta as
listas grandes (a ilha tem 573 preços e 60 ofertas).

## A leitura, em dado puro (`core/economy-screen.ts`)

- `economyScreen(project)` devolve `{currency, currencies, offers, prices, costs, unlocks, problems}` —
  a mesma leitura que a tela e a linha de comando usam, sem DOM.
- `editEconomy(project, commands)` aplica as edições: **tudo ou nada** (um comando inválido não muda
  nada), e no fim passa pelo `validateProject` — o mesmo validador de sempre. Os comandos:
  `currency.initial`, `offer.put`, `offer.remove`, `offer.price`, `offer.count`, `item.price`,
  `upgrade.prices`, `shelf.price`, `cost.set`, `unlock.set`.
- `parseStacks('madeira:2, pedra:1')` e `stacksText` são o vai-e-volta do texto dos materiais;
  `marcoOf(project, from)` põe o marco em palavras.

## Na linha de comando

```
npm run economy -- show <ws> [--json]
npm run economy -- check <ws> [--json]
npm run economy -- offer <ws> <item> <preço> [<quantos>]
npm run economy -- take-offer <ws> <item>
npm run economy -- price <ws> <item> <preço|->        # - tira o preço
npm run economy -- cost <ws> <obra|peça|terreno> <id> <item:qtd,...>
npm run economy -- unlock <ws> <prateleira|melhoria|rara|lua|oferta|obra> <id> <marco|->
```

- Toda alteração é **ensaio por padrão**: `--apply` grava, e só depois de o workspace inteiro passar
  pelo validador (grava em arquivo temporário e troca no lugar).
- `check` sai **1** quando algo não fecha, **2** uso errado, **3** arquivo inválido/alvo inexistente.
- `--json` devolve a leitura inteira (ou o relatório do `check`), para outra ferramenta consumir.

Exemplo na ilha: `npm run economy -- check Projects/island-demo/island-demo.freedom.json` →
`Economia conferida: 60 oferta(s), 573 preço(s), 59 custo(s), 90 desbloqueio(s) — tudo fecha.`

## Provas (`tests/economy-screen.test.ts`, 4/4)

1. **a leitura**: oferta, preços (item, melhoria com a escada, rara, lua cheia), custos (obra com
   horas, peça) e desbloqueios com o marco em palavras; a economia do exemplo fecha sem problema; sem
   nome na Jornada fica só o número (`marco 9`).
2. **a edição**: oito comandos numa só rodada mudam oferta, preço, custo, desbloqueio e moeda; o
   projeto original fica intacto; comando que não fecha (oferta inexistente, preço negativo, custo
   inexistente, melhoria inexistente) estoura com a mensagem certa e não muda nada.
3. **o que não fecha**: oferta com item fora do catálogo, oferta repetida, custo com material que não
   existe e marco além da Jornada aparecem na lista de problemas antes de virar defeito no jogo.
4. **a linha de comando**: `check` (0 e a contagem), `show` (texto e `--json`), ensaio que não grava,
   `--apply` gravando oferta/preço/custo/desbloqueio e a leitura de volta batendo; uso errado sai 2,
   alvo/arquivo inexistente sai 3.

## Limites ditos

- A tela **edita o que já existe**: oferta da loja, preço do item, custo de obra/peça/terreno e marco
  de abertura. **Criar** item, moeda, obra ou terreno novos continua nas outras telas (o item, por
  exemplo, tem arte, categoria e descrição que não cabem aqui).
- O preço de uma **melhoria** na tela mexe no primeiro degrau; a escada inteira (`prices`) se edita
  pela linha de comando (`upgrade.prices`) — na tela ela só aparece escrita ("preços: 3 → 5").
- O desbloqueio que vem de conquista, descoberta ou evento (`settings.milestones.origins`) **não**
  entra nesta lista: aqui só o marco simples (`from`).
- A lista de preços mostra 60 linhas por vez; o resto sai pelo filtro.
- A loja aceita **até 60 ofertas** (limite do próprio motor): ao tentar pôr a 61ª, a tela e o comando
  avisam em português ("tire uma antes de pôr outra") em vez de mostrar o erro cru do validador.
- Editar aqui não muda o **mercado rotativo** (preço do dia, estoque, caixa): aquele é do
  `docs/MARKET.md`, com tela e testes próprios.

## Onde o código mora

| Arquivo | O que faz |
|---|---|
| `packages/core/economy-screen.ts` | leitura (`economyScreen`), edições (`editEconomy`), comandos e o texto dos materiais |
| `packages/studio/economy-view.ts` | a aba Economia (moedas, ofertas, preços, custos, desbloqueios, filtro e "o que não fecha") |
| `packages/studio/main.ts` | a aba nova na barra |
| `packages/studio/systems-view.ts` | "Economia" sai da lista de "Em breve" |
| `tools/economy.ts` | a linha de comando (`npm run economy`) |
| `tests/economy-screen.test.ts` | as quatro provas |
