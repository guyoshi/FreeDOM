# FreeDOM Agent — a CLI de automação do motor (fase 1)

`tools/freedom.ts` é a **interface única de automação** do FreeDOM: uma IA (ou o criador)
descobre se o ambiente está pronto, abre um jogo de verdade numa sessão isolada, olha o que a
página mostra, tira uma foto e fecha a sessão — com saída para humano ou `--json` para máquinas.
Faz parte do plano "FreeDOM pronta para IA" (ficha P110 do planejamento do jogo); esta é a
**fase 1**. Gravação, replay e cenários são das fases seguintes e ainda respondem `NOT_YET`.

```
npm run freedom -- doctor --json
npm run freedom -- agent start --project examples/demo/demo.freedom.json
npm run freedom -- agent inspect --id <id> --json
npm run freedom -- agent screenshot --out tmp/tela.png --id <id>
npm run freedom -- agent stop --id <id>
```

## Comandos

| Comando | O que faz |
|---|---|
| `doctor [--project <arq>] [--no-browser] [--chromium <caminho>]` | Confere Node, Vite, Playwright (Node), Chromium, permissão de gravar, o projeto (se dado) e o renderizador WebGL (diz quando é desenho por software). Não cria sessão nem mexe em arquivo. |
| `project validate <arq>` | Valida o `.freedom.json` pela CLI de autoria (`validateWorkspace`). |
| `project inspect <arq>` | Resumo do projeto (`inspectWorkspace`). |
| `agent start --project <arq> [--visible] [--software] [--viewport 1280x720] [--chromium <caminho>]` | Abre o jogo de verdade: servidor Vite próprio + Chromium isolado em `play.html?projeto=…`; espera o jogo carregar e devolve o id da sessão. |
| `agent status [--id <id>]` | Sessões abertas, vivas ou mortas, com o estado de cada uma. |
| `agent inspect [--id <id>]` | Lê a página: título, se está carregando, se está na tela de título, canvas, texto da tela, `freedomPerf` e o resumo do log de sessão (`freedomRunLog`), além dos erros de console. |
| `agent screenshot --out <arquivo.png> [--id <id>]` | Foto da tela do jogo. |
| `agent stop [--id <id>]` | Fecha browser, servidor e apaga a sessão. Sem `--id`, fecha todas. |
| `agent record / replay / test` | Fase 3 do plano: responde `NOT_YET` com a explicação. |

Sem `--id`, os comandos `inspect`, `screenshot` e `stop` usam a única sessão aberta; com mais de
uma, pedem `--id` (erro `AMBIGUOUS`).

## Saída e códigos

Com `--json` a resposta é sempre um objeto: `{ok:true, …}` ou
`{ok:false, error:{code, message}}`. Os códigos de saída são previsíveis:

| Código de saída | `error.code` | Quando |
|---:|---|---|
| 0 | — | deu certo |
| 1 | `INTERNAL` | erro inesperado |
| 2 | `USAGE` | comando ou opção errada |
| 3 | `PROJECT_NOT_FOUND` / `INVALID_PROJECT` | o projeto não existe ou não valida |
| 4 | `NO_CHROMIUM` | Chromium não encontrado (rode `python -m playwright install chromium` ou aponte `FREEDOM_CHROMIUM` / `--chromium`) |
| 5 | `NO_SESSION` | não há sessão aberta (ou ela morreu) |
| 6 | `START_FAILED` | a sessão não abriu a tempo (o log fica em `<sessões>/<id>.log`) |
| 7 | `NOT_YET` | fase seguinte do plano |
| 8 | `AMBIGUOUS` | mais de uma sessão aberta: use `--id` |
| 9 | `NOT_READY` | a página ainda não terminou de carregar |

## O que a sessão garante

- **Não mexe no save real do jogador.** Cada sessão abre um Chromium novo com contexto em
  memória (`newContext`): IndexedDB, `localStorage` e preferências nascem vazios e morrem com a
  sessão. Nada é escrito no perfil do navegador do criador.
- **Não fecha o que não é dela.** O servidor Vite e o Chromium da sessão são processos filhos do
  daemon, com pid anotado no arquivo da sessão; o `stop` só encerra esses.
- **Não há ponte de controle na página.** O daemon não injeta script nenhum no jogo: ele lê o
  que a página já publica (`freedomPerf`, `freedomRunLog`, DOM) e tira foto. Nada de avaliar
  código arbitrário, teclar ou mudar o estado — isso é a fase 2 (jogar de verdade), com
  seletores semânticos e comandos explícitos.
- **Controle só local e com token.** O daemon escuta só em `127.0.0.1`, numa porta sorteada, e
  exige o cabeçalho `x-freedom-token` com o token da sessão. O token e o arquivo da sessão ficam
  em `%TEMP%/freedom-agent` (ou `FREEDOM_AGENT_HOME`), fora do Git.
- **Renderização por software é dita como tal.** Em modo `--headless` (padrão) o Chromium desenha
  por software (SwiftShader); `--visible` abre janela com a placa de verdade. `doctor` e
  `inspect` mostram o renderizador lido do WebGL.

## Como funciona por dentro

- `tools/freedom.ts` — a CLI (parser, ajuda, códigos de saída, comandos).
- `tools/agent/session.ts` — arquivo da sessão (id, projeto, portas, token, modo, janela, pids,
  versão do motor, Chromium) e portas livres.
- `tools/agent/browser.ts` — onde está o Chromium: `FREEDOM_CHROMIUM`/`--chromium`, senão a
  pasta do Playwright já instalada (`ms-playwright`), sem baixar outro navegador.
- `tools/agent/doctor.ts` — as conferências do `doctor` e a leitura do WebGL.
- `tools/agent/daemon.ts` — o processo da sessão: sobe o Vite, abre o Chromium, carrega o jogo e
  atende `GET /status`, `GET /inspect`, `POST /screenshot`, `POST /stop`.
- `tools/agent/client.ts` — o cliente local que a CLI usa para falar com o daemon.
- `node_modules/playwright-core` (devDependency, versão igual à do Playwright do Python) — a
  biblioteca de automação; o navegador já estava no cache do Playwright.

O jogo é aberto pelo mesmo caminho do jogador: `play.html?projeto=<arquivo>`, servido pelo Vite a
partir da pasta do FreeDOM — por isso o projeto precisa estar dentro dela (`Projects/<id>/…` ou
`examples/demo/…`). `examples/demo/demo.freedom.json` é a fixture genérica da engine (duas
pessoas no mapa), usada pelos testes e pelo benchmark do CI: o agente funciona sem nenhum jogo
do criador.

## Limites desta fase

- Sem cliques, teclas ou arrastos: a fase 2 é que "joga". Hoje `inspect` mostra a tela de título
  ou o jogo já rodando, sem entrar no jogo por conta própria.
- Sem vídeo, trace ou replay (fase 3) e sem comparação visual (fase 4).
- Um projeto fora da pasta do FreeDOM não é servido pelo Vite (o `play.html` exige o mesmo
  endereço).
