# Capacidades do motor — o cardápio consultável (v0.9)

`npm run capabilities` responde a pergunta que toda IA deveria fazer **antes de programar**:
"isso o motor já sabe fazer? está pela metade? falta?". Antes existiam só dois catálogos de
dependência/ação (`npm run modules`, `npm run catalogue`); este é o catálogo das **capacidades de
jogo** (andar, salvar, plantar, dialogar, iluminar…).

A fonte é `packages/core/capabilities.ts` (Zod, sem fs e sem DOM) — o Studio e um MCP futuro leem a
mesma lista. O comando é `tools/capabilities.ts`.

| Comando | O que responde |
|---|---|
| `npm run capabilities` | Todas as capacidades por domínio e estado, com a conta no topo. |
| `npm run capabilities -- find "pescar"` | O que responde a uma intenção em linguagem natural (ignora acento e maiúscula). |
| `npm run capabilities -- show economy` | Detalhe: estado, arquivos, testes, ações de evento, dependências, doc, nota. |
| `--domain fundacao\|gameplay\|mundo\|apresentacao` | Filtra por domínio. |
| `--state integrated\|partial\|planned` | Filtra por estado (pronta / parcial / falta). |
| `--json` | Os mesmos dados em objeto (`{ok:true,…}` ou `{ok:false,error}`). Saída: 0 achou, 2 uso errado, 3 não existe. |

## O que cada capacidade guarda

`id` estável, `title`, `domain`, `summary` (uma linha), `state`, `intents` (palavras que levam até
ela), `files` (código real), `tests` (prova real), `actions` (ids do catálogo de eventos),
`modules` (ids de `npm run modules`), `dependsOn` (outras capacidades), `doc`, `example`, `note`.

Estados, sem enfeite:

- **integrated** — código + teste que existem. É o que dá para usar hoje.
- **partial** — funciona em parte, ou a base é do motor e o conteúdo é de cada jogo.
- **planned** — não existe ainda; o campo `note` diz o que falta. Serve para **não prometer**.

## Honestidade cobrada por teste

`tests/capabilities.test.ts` reprova o catálogo se:

- uma capacidade `integrated` ficar sem arquivo ou sem teste;
- uma `planned` citar arquivo, teste ou deixar de dizer o que falta;
- qualquer `files`, `tests` ou `doc` não existir no disco;
- alguma `actions` não estiver no catálogo de eventos, ou algum `modules` não estiver em
  `npm run modules`, ou algum `dependsOn` não existir;
- dois ids iguais; domínio vazio; intenção faltando.

Por isso, **capacidade nova entra junto do teste** — ou entra como `partial`/`planned`.

## Como acrescentar uma capacidade

1. `npm run capabilities -- find "<intenção>"` — talvez já exista (aí é ampliar, não criar).
2. Procure o comportamento no código (`npm run catalogue`, `npm run freedom -- context <domínio>`).
3. Acrescente a entrada em `packages/core/capabilities.ts` com os caminhos reais.
4. Rode `node --test tests/capabilities.test.ts` — ele acusa caminho ou id que não existe.

## O que já está no cardápio (45 capacidades)

| Área | Quantas | Exemplos de intenção |
|---|---|---|
| Fundação | 12 | andar, colidir, câmera, salvar, eventos, diálogo, idioma, módulos, prefabs |
| Gameplay | 19 | inventário, necessidades, rotinas, economia, fabricar, plantar, missão, lixo, relações, casas |
| Mundo | 10 | clima, luz, mapas, relevo, água e maré, pesca, animais, bichos, natureza |
| Apresentação | 4 | som e música, avisos, partículas, interface e menus |

Estado hoje: **34 prontas, 8 parciais, 3 por fazer**. Consultas de conferência:
`find "pescar"` → `fishing`; `find "serraria"` → `production-stations` (parcial, porque as quatro
estações são do jogo); `find "nadar"` → `swimming` (por fazer); `find "traduzir"` → `localization`;
`find "modulo"` → `modules` (parcial: o jogo já respeita a seleção, falta pacote menor por projeto);
`find "variante"` → `prefabs`.

## Limites (declarados)

- É um **retrato curado**: 45 capacidades (34 prontas, 8 parciais, 3 por fazer), não a lista
  exaustiva de tudo que o motor faz. Ainda fora, de propósito: animação de sprites, cutscene, sons
  de passo e as ferramentas de autoria — entram quando houver teste que sustente o estado
  `integrada`.
- Não substitui o catálogo de **ações de evento** (`npm run catalogue`) nem o de **módulos**
  (`npm run modules`): ele aponta para os dois.
- Não é busca no código: quem procura arquivo/símbolo usa `npm run freedom -- code/context`.
- A frente de **marcos** (origem de desbloqueio, conquistas, descobertas) é da sessão Oráculo; aqui
  ela aparece como `partial` com a nota dizendo para consumir de lá.
- Capacidade deixa de ser `planned` só quando código **e** teste existirem; documento sozinho não
  muda o estado.
