# Localização (D7) — os textos do projeto fora do código

O projeto guardava o idioma (`settings.language`: pt-BR ou en-GB) e **nada usava**: trocar o idioma não
mudava uma letra no jogo. Agora existe a **tabela de textos do projeto**, com queda para pt-BR, catálogo
de chaves, painel no Studio e comando — e o renderizador das telas do projeto já a aplica.

## A tabela

`project.localization`, na mesma forma que o pacote de evento já usava (`core/event-templates.ts`):

```json
{"fallback":"pt-BR","translations":{"en-GB":{"tela:pause:title:text":"Paused"}}}
```

- `fallback` é o idioma de onde os textos saem (o original mora no próprio projeto, em português).
- `translations` guarda, por idioma, cada chave com o texto traduzido.

## As chaves (`core/localization.ts` → `textCatalog`)

| Onde | Chave | Texto de origem |
|---|---|---|
| Fala de receita | `fala:<receita>:<n>` | o texto do `dialogue.show` (n = 1ª, 2ª… na receita) |
| Item | `item:<id>:name`, `item:<id>:description` | nome e descrição do item |
| Missão | `missao:<id>:name`, `:summary`, `passo:<passo>:name`, `:hint`, `objetivo:<n>` | nome, resumo, passos e objetivos |
| Marco | `marco:<n>:name` | nome do marco (n = 1º, 2º…) |
| Tela do projeto | `tela:<tela>:name`, `<widget>:text`, `<widget>:label` | nome da tela, texto e rótulo de botão |
| Personagem | `personagem:<id>:name` | nome do personagem |

A queda é sempre a mesma: **idioma pedido → tábua de queda (pt-BR) → texto original do projeto**
(`localize`). Há também `textTranslator`, que traduz **pelo texto de origem** — serve para o motor
aplicar a tabela onde só recebe a frase pronta.

## O que já roda em outra língua

`renderScreen` (o desenho das telas do projeto) aceita um tradutor: os **textos e os rótulos de botão
das telas** saem da tabela no idioma escolhido, com queda para o português. O tradutor foi ligado no
preview do Studio (aba Telas) e na simulação.

## O que ainda NÃO roda (dito com todas as letras)

1. **Os textos do próprio motor** — janelas do HUD (mochila, armazém, loja, moradores, pausa,
   configurações), tela de título e avisos — continuam em português no código. Virar cada um para chave
   é uma passada longa, arquivo por arquivo.
2. **A caixa de fala do jogo** ainda não lê a tabela do projeto: o tradutor por texto de origem está
   pronto e testado, falta ligá-lo no caminho do evento até a fala.

Por isso o item está marcado **feito em parte** no roadmap e a capacidade `localization` continua
**parcial**.

## No Studio: painel Idiomas (aba Sistemas)

Junto do "Idioma padrão": escolhe o idioma do jogo, um filtro por chave/texto, e a lista de textos do
projeto — cada linha com o texto original no lugar da tradução vazia e o estado ao lado (`traduzido`,
`em português (queda)`, `sem tradução`). No alto, "o que não fecha": quantos textos faltam no idioma e
chaves que não existem mais no projeto. Toda mudança passa pelo validador do projeto, em tudo ou nada
(`editLocalization`), e o idioma de queda é protegido (o texto original mora no projeto).

## Na linha de comando

```
npm run lang -- keys <ws> [--lang en-GB] [--json]
npm run lang -- missing <ws> [--lang en-GB] [--json]
npm run lang -- check <ws> [--lang en-GB] [--json]
npm run lang -- set <ws> <chave> <texto...> [--lang en-GB]
npm run lang -- remove <ws> <chave> [--lang en-GB]
```

- Sem `--lang`, vale o idioma escolhido no projeto.
- Toda alteração é **ensaio por padrão**: `--apply` grava depois de o workspace inteiro passar pelo
  validador (arquivo temporário e troca no lugar).
- `check` sai **1** quando falta tradução ou há chave órfã, **2** uso errado, **3** arquivo inválido ou
  chave que não existe.

## Provas (`tests/localization.test.ts`, 4/4)

1. **o catálogo**: uma chave por texto (falas com chave própria, item com nome e descrição, missão com
   passos e objetivos, marco, tela com texto e rótulo, personagem) e nenhuma chave repetida.
2. **a queda**: idioma pedido → queda → original, nas quatro situações, e o tradutor por texto de
   origem achando a chave pela frase.
3. **traduzir**: tudo ou nada, projeto original intacto, "falta" dita, chave órfã acusada, idioma de
   queda protegido e texto vazio recusado.
4. **a linha de comando**: `keys` (texto e `--json`), `missing`, `check` saindo 1 sem tradução, ensaio
   que não grava, `--apply` gravando, remoção voltando ao português e os códigos 2 e 3.

## Onde o código mora

| Arquivo | O que faz |
|---|---|
| `packages/core/localization.ts` | a tabela, o catálogo de chaves, a queda (`localize`) e o tradutor por texto de origem |
| `packages/core/localization-screen.ts` | a leitura (`localizationScreen`), e as edições (`editLocalization`) com o validador |
| `packages/core/model.ts` | `project.localization` no validador do projeto |
| `packages/runtime-phaser/ui.ts` | `renderScreen` traduz texto e rótulo de botão das telas do projeto |
| `packages/studio/lang-panel.ts` | o painel Idiomas (aba Sistemas) |
| `tools/lang.ts` | a linha de comando (`npm run lang`) |
| `tests/localization.test.ts` | as quatro provas |
