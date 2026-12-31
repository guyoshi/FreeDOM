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
- **Sem ponte arbitrária na página.** O daemon não avalia código livre, não mexe no estado do
  jogo e não injeta script de controle: ele **lê** o que a página publica (`freedomPerf`,
  `freedomRunLog`, o registro somente leitura `freedomInspect` com as seções `view`, `world`,
  `ui`, `runLog`) e **manda entradas de jogador** (tecla, clique, arrasto, roda, toque) como um
  jogador faria. A partir da fase 2 há também o `freedomScreenOf(x,y)`, que converte ponto do
  mapa em pixel da tela usando a câmera real da página.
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

## Fase 2 — jogar de verdade e inspeção semântica (31/12/2026)

O agente agora **entra no jogo e joga** com entradas reais, e **enxerga o jogo por dentro** só
com leitura.

| Comando | O que faz |
|---|---|
| `agent key <tecla> [--hold ms] [--times N]` | Aperta uma tecla; `--hold` segura (andar), `--times` repete. |
| `agent click (--at x,y \| --world x,y \| --text "Rótulo") [--button left\|right\|middle]` | Clica em pixel, em ponto do mapa (convertido pela câmera/zoom da página com `freedomScreenOf`) ou pelo **nome do botão** (seletor semântico do Playwright: papel `button` pelo nome, depois `data-testid`, depois texto). |
| `agent drag x1,y1 x2,y2 [--steps N] [--hold ms]` | Arrasta com o mouse (mapa, item, câmera). |
| `agent wheel <dy> [--at x,y]` | Roda do mouse (zoom da câmera). |
| `agent tap x,y` | Toque de tela (sessão com `--touch`; sem toque, vira clique e diz isso). |
| `agent wait --for <condição> [--timeout ms]` | Espera **condição**: `ready`, `title`, `playing`, `dialog`, `no-dialog`, `text:<trecho>`, `sel:<css>`, `log>=N`. Nunca dorme um tempo fixo no lugar de esperar; estourou, sai com `TIMEOUT` (código 10) e diz quanto esperou. |
| `agent inspect [--section view,world,ui,runLog] [--limit N]` | Além do que já lia, devolve as **seções** da inspeção. |

### Seções de `inspect` (somente leitura)

- `view` — câmera (`x`, `y`, `zoom`, alvo), caixa do mapa na tela, tamanho do tile, mapa atual.
- `world` — mapa atual, quem é o jogador, dia/hora do jogo e cada pessoa: `id`, nome, `x`, `y` e
  o que está fazendo (`activityOf`).
- `ui` — tela de título presente, botões com retângulo e `disabled` (inclui `[data-testid]`),
  diálogos abertos (`dialog[open]`), janelas do jogo (`.gh`, ex.: Configurações, Pausa), recado
  do topo (`#message`) e um trecho do texto da tela.
- `runLog` — resumo e entradas do log da partida.

`--limit N` corta listas compridas e põe a conta em `_cut` (`caminho → {shown, total}`).

### Como um jogo acrescenta a própria inspeção (sem tocar na engine)

O motor registra as seções genéricas em `packages/core/inspect.ts` (`InspectRegistry`). Um jogo
pode registrar as suas pelo módulo dele (ex.: `freedomInspectRegistry.register('maria', () => ({
energia, moeda }))`); nada de nome de morador ou de item da ilha no núcleo. O teste
`tests/inspect.test.ts` cobre o registro, o isolamento de erro (uma seção que estoura vira
`{error}` e não derruba as outras) e o corte por `--limit`.

### Sessão estável durante o trabalho

O servidor de jogo da sessão usa `tools/agent/vite.agent.config.mjs`: o mesmo `play.html` e os
mesmos plugins, **sem recarregar a página quando um arquivo muda**. Sem isso, uma IA editando o
motor (ou outra sessão trabalhando junto) derrubaria a partida de quem está testando.

### Evidência (31/12/2026, PC do criador, fixture `examples/demo/demo.freedom.json`)

1. `agent start` → `click --text "Opções"` → `wait --for text:Configurações` (7 ms) →
   `inspect --section ui` mostrou a janela "Configurações Som Geral − 10 + …" →
   `click --text Fechar` fechou.
2. `click --text "Novo jogo"` → `wait --for text:Começar` (5 ms) → `click --text Começar` →
   `wait --for playing` (5,2 s) → jogo rodando, tela de título fora.
3. `inspect --section world`: Jogador (3, 3) e Vizinho (8, 4), ambos "Parado"; `view`: câmera
   (8; 4,5), zoom 80, caixa 1280×960.
4. `key ArrowRight --hold 900` → Jogador foi de x=3 para **x=8** (andou de verdade).
5. `click --world 5,3` → pixel (400, 360), exatamente o calculado pela câmera.
6. `wheel -240 --at 640,480` → zoom 80 → 88 (o glide do jogo).
7. `screenshot` → foto da tela com os dois personagens e o mundo ampliado.
8. `stop` → sessão, servidor e navegador fechados, nada sobrando.

## Limites desta fase

- **Sem vídeo, trace ou replay** (fase 3) e sem comparação visual (fase 4).
- **Entrada emulada não é controle físico**: teclado, mouse e toque são entradas reais do
  navegador, mas não substituem testar um controle de verdade (o `Input` da engine também lê
  gamepads; o agente ainda não). `tap` precisa de `--touch` na sessão; sem isso cai para clique.
- **Nada de estado mutado por fora**: só entram ações de jogador (tecla/clique/arrasto/roda/toque)
  e só sai leitura. Um fluxo de teste tem que vencer o jogo pelas entradas, não por atalho.
- Um projeto fora da pasta do FreeDOM não é servido pelo Vite (o `play.html` exige o mesmo
  endereço).
