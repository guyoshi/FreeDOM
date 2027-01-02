# Benchmark de criação (Lote F, item F3)

Nove tarefas **originais** e **repetíveis** de fabricar um jogo, cada uma medida sozinha. A
pergunta que ele responde: *quanto custa ir do pedido ao jogo jogável **sem escrever código novo**?*

```
npm run bench                      # a bateria inteira (mediana de 3 rodadas por tarefa)
npm run bench -- --repeat 5        # mediana de 5 rodadas
npm run bench -- --task molde-colonia --json
npm run bench -- --out medicoes/bench-2027-02-01.json
```

Sai `0` quando todas as tarefas fecham, `1` quando alguma não fecha, `2` em uso errado. Com
`--out`, a medição é gravada e **não se sobrescreve** (nome que já existe é recusado).

## As nove tarefas

| id | o que a tarefa fabrica | peças reaproveitadas |
|---|---|---|
| `pedido-pt` | pedido em português → protótipo jogável (17 passos do roteiro) | 4 |
| `pedido-en` | o mesmo jogo pedido em inglês | 4 |
| `ficha-jogo` | ficha de jogo em JSON (schema estrito) → jogo válido | 2 |
| `molde-colonia` | molde de gênero *Colônia* → jogo jogável e validado | 2 |
| `molde-aventura` | molde de gênero *Aventura* → jogo jogável e validado | 2 |
| `ajuste-dado` | mudar uma regra do jogo copiando e mexendo num número | 2 |
| `simular-sete-dias` | sete dias de jogo simulado no Node (dia de 10 s, semente 1) | 3 |
| `conferir-telas` | cada tela medida em 1280×720, 1920×1080 e 2560×1440 | 2 |
| `auditar-assets` | imagem duplicada, peça sem uso e referência quebrada | 1 |

## O que cada coluna significa

| coluna | o que é |
|---|---|
| `ms` | tempo até o resultado — a mediana das rodadas (só este número muda de máquina para máquina) |
| `outputBytes` | tamanho do que a tarefa fabricou |
| `newCode` | linhas de código novo que a tarefa exigiu — **zero** nas nove: tudo é dado e reuso |
| `reuse` | peças do motor que a tarefa reaproveitou (o nome de cada uma vai no `--json`) |
| `errors` | problemas que o resultado apresentou (o validador cobra, não a leitura) |
| `ok` | o resultado fecha: passou no validador do motor |
| `stable` | as rodadas deram o mesmo `hash` — tarefa que muda de resultado não é repetível |

## Medido em 02/01/2027 (Windows, Node v24.15.0, mediana de 3 rodadas)

| tarefa | ms | saída | código novo | reuso | erros | repetível |
|---|---|---|---|---|---|---|
| `pedido-pt` | 62 | 28,1 KB | 0 | 4 | 0 | sim |
| `pedido-en` | 37 | 28,1 KB | 0 | 4 | 0 | sim |
| `ficha-jogo` | 9 | 28,2 KB | 0 | 2 | 0 | sim |
| `molde-colonia` | 7 | 29,2 KB | 0 | 2 | 0 | sim |
| `molde-aventura` | 6 | 28,0 KB | 0 | 2 | 0 | sim |
| `ajuste-dado` | 6 | 29,2 KB | 0 | 2 | 0 | sim |
| `simular-sete-dias` | 123 | 138 B | 0 | 3 | 0 | sim |
| `conferir-telas` | 6 | 1,2 KB | 0 | 2 | 0 | sim |
| `auditar-assets` | 4 | 159 B | 0 | 1 | 0 | sim |
| **total** | **260 ms** | **172,3 KB** | **0** | **22** | **0** | **9 de 9** |

Um jogo inteiro e jogável sai em **dezenas de milissegundos**, sem uma linha de código novo: o que
muda entre um jogo e outro é dado (molde, ficha, pedido), não desenho de programa.

## O que este benchmark não é

- **Não é o benchmark do agente** (`npm run freedom -- benchmark`): aquele mede o custo de contexto
  e de leitura do código; este mede a fabricação do jogo, tarefa por tarefa.
- **Não mede tokens nem fatura.** Medir token e custo é decisão do criador (missão §20) e segue
  adiada; por isso nenhuma coluna aqui fala de dinheiro.
- **Não inclui o build nem a exportação** na bateria padrão: `npm run build` leva cerca de 22 s
  nesta máquina, e a exportação (F1) precisa do build antes. Os dois ficam medidos onde já vivem:
  o build no CI (`.github/workflows/benchmark.yml`) e a exportação no próprio comando
  (`npm run export`, ver `docs/EXPORT.md`).
- **Não é competição entre modelos**: é a régua do motor. Para comparar duas IAs, cada uma faz as
  mesmas nove tarefas e a diferença aparece em `newCode`, `errors` e `ok` — que é o que a missão
  pede ("código novo, reuso, erros, build").

| Arquivo | O que é |
|---|---|
| `packages/core/creation-bench.ts` | as nove tarefas e a medição (puro; a mesma conta em qualquer máquina) |
| `tools/bench.ts` | o comando (`npm run bench`) |
| `tests/creation-bench.test.ts` | os testes do gate do F3 |
