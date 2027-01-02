# Missões como tela visual (D6)

Objetivos, passos e recompensa da missão num lugar só: legíveis para quem não mexe em código e
editáveis na hora, com **o mesmo validador** do resto do projeto. Antes, `Missões` aparecia em
Sistemas como "Em breve" e a missão só existia como ações de evento (`quest.start`, `quest.task`,
`quest.finish`) com variáveis soltas — não havia onde escrever os passos, os objetivos e a recompensa.

## O que a missão é, agora que é dado

Uma missão fica em `project.quests` (lista; até 40 missões, 6 passos cada, 6 objetivos por passo):

| Campo | O que é |
|---|---|
| `id`, `name` | o id (usado pelas ações de evento) e o nome que o jogador lê |
| `summary` | uma linha de resumo (opcional) |
| `giver` | quem dá a missão: id de um personagem do projeto (opcional) |
| `from` | só aparece depois deste **marco da Jornada** (opcional; 1 é o primeiro) |
| `steps[]` | os passos, em ordem: `id`, `name`, `hint` (ajuda de uma linha) e `goals[]` |
| `reward` | o que a missão dá: `items` (item → quantos), `money` (moeda → quanto) e `unlocks` (chaves como `offer:bolo`) |

**Os objetivos falam a mesma língua dos marcos**: cada objetivo é um `goal` igual ao da Jornada —
`label` (o que o jogador lê), `kind` (a medida: obras prontas, moradores, itens guardados, coisas no
chão, contador do jogo, casas, espécies pescadas, pratos feitos, entradas da coleção, corações,
habilidades, céus vividos, estações vividas, decoração, animais), `count` (quantos), e os opcionais
`of` e `items`. Por isso o objetivo é escrito como o criador lê: **"Colher morangos — 5 contador do
jogo (harvest)"**, **"Guardar madeira — 10 itens guardados [madeira]"**.

**A ligação com o jogo**: a missão e os passos usam os mesmos ids que as ações de evento já
escrevem — `quest-<id>` para a missão e `quest-<id>.<passo>` para cada passo. Hoje é a ação de evento
que liga e desliga os passos; o dado novo é o que descreve a missão para quem autora (e o que o
painel de missões do jogo vai ler quando for feito).

## O que a tela mostra (aba Missões)

- **Lista** das missões com quantos passos cada uma tem, e **Nova missão** (já vem com um passo e um
  objetivo de exemplo para trocar).
- **Nome**, **resumo**, **quem dá** (lista dos personagens) e **abre em** (lista dos marcos pelo nome —
  `marco 2 — «Mãos à obra»` — ou "sempre").
- **Passos** em ordem, com subir/descer/remover, nome, ajuda e os **objetivos**: o que fazer, a medida,
  quantos, de quem/do quê (`of`) e os itens (`items`). Novo objetivo e remover objetivo.
- **Recompensa** em três campos escritos como texto: itens (`madeira:5, pedra:2`), moedas
  (`coins:100`) e desbloqueios (`offer:bolo`).
- **"O que não fecha"**: a lista de problemas da missão (veja abaixo), no alto da tela.

## O que o "não fecha" acusa

- Objetivos pelo **mesmo auditor dos marcos** (`auditProgression`): contador que nenhum sistema
  alimenta, céu que não existe, mais céus do que existem, nível de casa/habilidade fora da faixa,
  objetivo `placed` sem itens, `stock` com itens e `of` ao mesmo tempo, item repetido…
- Recompensa dando **item** ou **moeda** que não existem no catálogo.
- **Quem dá** que não é um personagem do projeto.
- **Marco** além da quantidade de marcos da Jornada.

O validador do projeto pega a forma (id repetido, passo sem objetivo, campo fora do limite, limite de
quantidade); o "não fecha" pega o **conteúdo** — o que passaria na forma e ficaria sem efeito no jogo.

## Na linha de comando

```
npm run quests -- list <ws> [--json]
npm run quests -- show <ws> <id> [--json]
npm run quests -- check <ws> [--json]
npm run quests -- new <ws> <id> <nome>
npm run quests -- step <ws> <id> <passo> <nome>
npm run quests -- goal <ws> <id> <passo> <rótulo> <medida> <quantos> [--of x] [--items a,b]
npm run quests -- drop <ws> <id> <passo> <objetivo>      # objetivo pelo número (1, 2, 3…)
npm run quests -- step-remove <ws> <id> <passo>
npm run quests -- reward <ws> <id> [--items a:1] [--money moeda:1] [--unlocks a,b]
npm run quests -- giver <ws> <id> <personagem|->
npm run quests -- from <ws> <id> <marco|->
npm run quests -- remove <ws> <id>
```

- Toda alteração é **ensaio por padrão**: `--apply` grava, e só depois de o workspace inteiro passar
  pelo validador (arquivo temporário e troca no lugar).
- `check` sai **1** quando alguma missão tem problema, **2** uso errado, **3** arquivo inválido/alvo
  inexistente.
- `--json` devolve a leitura inteira (ou o relatório do `check`).

Exemplo:

```
npm run quests -- new jogo.freedom.json colheita "A colheita" --apply
npm run quests -- goal jogo.freedom.json colheita inicio "Colher morangos" tally 5 --of harvest --apply
npm run quests -- reward jogo.freedom.json colheita --items madeira:5 --money coins:100 --apply
npm run quests -- show jogo.freedom.json colheita
```

## Provas (`tests/quests.test.ts`, 4/4)

1. **a leitura**: dois passos, objetivos escritos com a medida em palavras, recompensa escrita, marco
   pelo nome, e as peças soltas (`goalText`, `rewardText`, `questMarco`).
2. **a edição**: renomear, tirar resumo, tirar o marco, subir um passo, criar passo e objetivo,
   remover objetivo, trocar a recompensa — numa rodada só; o projeto original fica intacto; os erros
   certos para missão/passo inexistente, último passo, último objetivo e passo repetido.
3. **o "não fecha"**: contador que ninguém alimenta, cinco céus, item e moeda fora do catálogo,
   personagem que não existe e marco além da Jornada — e o validador do projeto aceitando tudo (é a
   tela que avisa).
4. **a linha de comando**: do ensaio ao `--apply` montando a missão do zero, a leitura conferindo,
   um objetivo impossível derrubando o `check` (sai 1) e saindo com o `drop`, e os códigos de uso
   errado (2) e alvo inexistente (3).

## Limites ditos

- A missão é **dado de autoria**: quem liga e desliga os passos no jogo continua sendo a ação de
  evento (`quest.start`, `quest.task`, `quest.finish`), com `questId` = id da missão e `taskId` = id
  do passo. Um **painel de missões no jogo** e a contagem automática dos objetivos (medir o `goal` e
  virar o passo sozinho) ainda não existem — é o próximo passo, e é por isso que a capacidade
  `quests` continua **parcial**.
- A recompensa é **descrita** aqui; entregar item/moeda/desbloqueio ao terminar ainda é trabalho de
  evento no jogo de hoje.
- O objetivo não tem arte própria: usa `icon` (o emoji que o jogo desenha) e o `label` escrito.
- `unlocks` da recompensa aceita qualquer chave `tipo:chave`; não há conferência de que a chave
  existe (o mesmo vale para os marcos).

## Onde o código mora

| Arquivo | O que faz |
|---|---|
| `packages/core/quests.ts` | o dado (missão, passo, objetivo, recompensa), o texto do objetivo e da recompensa, missão/passo novos |
| `packages/core/quest-screen.ts` | a leitura (`questScreen`), o "não fecha" (`questProblems`) e as edições (`editQuests`) |
| `packages/core/model.ts` | `project.quests` no validador do projeto |
| `packages/studio/quests-view.ts` | a aba Missões |
| `packages/studio/main.ts` | a aba nova na barra |
| `packages/studio/systems-view.ts` | "Missões" sai da lista de "Em breve" |
| `tools/quests.ts` | a linha de comando (`npm run quests`) |
| `tests/quests.test.ts` | as quatro provas |
