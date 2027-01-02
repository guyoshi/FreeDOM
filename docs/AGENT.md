# FreeDOM Agent — a CLI de automação do motor (fases 1 a 4; fase 5 em andamento)

`tools/freedom.ts` é a **interface única de automação** do FreeDOM: uma IA (ou o criador)
descobre se o ambiente está pronto, abre um jogo de verdade numa sessão isolada, olha o que a
página mostra, joga, grava, repete, mede e tira uma foto — com saída para humano ou `--json`
para máquinas. Faz parte do plano "FreeDOM pronta para IA" (ficha P110 do planejamento do
jogo); as fases 1 a 4 estão prontas e documentadas abaixo, a fase 5 (cenários de aceitação
dentro de um jogo de verdade) está no fim deste documento.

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
| `doctor [--project <arq>] [--no-browser] [--chromium <caminho>] [--out <pasta\|arquivo.json>]` | Confere Node, Vite, Playwright (Node), Chromium, TypeScript, permissão de gravar, sessões mortas, o projeto (se dado) e o renderizador WebGL (diz quando é desenho por software). Não cria sessão nem mexe em arquivo do criador; com `--out`, salva só o JSON da conferência, datado e sem sobrescrever (igual ao `benchmark`). |
| `project validate <arq>` | Valida o `.freedom.json` pela CLI de autoria (`validateWorkspace`). |
| `project inspect <arq>` | Resumo do projeto (`inspectWorkspace`). |
| `agent start --project <arq> [--visible] [--software] [--viewport 1280x720] [--chromium <caminho>]` | Abre o jogo de verdade: servidor Vite próprio + Chromium isolado em `play.html?projeto=…`; espera o jogo carregar e devolve o id da sessão. |
| `agent status [--id <id>]` | Sessões abertas, vivas ou mortas, com o estado de cada uma. Só limpa sessão com morte confirmada (conexão recusada na porta de controle); sessão lenta, sem resposta ou com token recusado continua listada, sem matar processo. Arquivo de sessão inválido aparece como inválido, também sem matar pid. |
| `agent inspect [--id <id>]` | Lê a página: título, se está carregando, se está na tela de título, canvas, texto da tela, `freedomPerf` e o resumo do log de sessão (`freedomRunLog`), além dos erros de console. |
| `agent screenshot --out <arquivo.png> [--id <id>]` | Foto da tela do jogo. |
| `agent stop [--id <id>]` | Fecha browser, servidor e apaga a sessão. Sem `--id`, fecha todas. |
| `agent start … --record <pasta>` / `agent replay <pasta>` | Fase 3: gravar a sessão e repeti-la comparando o hash do estado (ver a fase 3 abaixo). |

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
| 10 | `TIMEOUT` | espera não aconteceu ou chamada sem resposta no prazo (não prova que a sessão morreu) |
| 11 | `NOT_FOUND` | botão/texto não achado na tela |
| 12 | `NO_TEST_MODE` | sessão fora do modo de teste determinístico |
| 13 | `REPLAY_DIFF` | o replay divergiu do gravado |
| 14 | `VISUAL_DIFF` | a imagem passou da tolerância visual |
| 15 | `BAD_TOKEN` | o arquivo de sessão não combina com o daemon (token recusado) |

## O que a sessão garante

- **Não mexe no save real do jogador.** Cada sessão abre um Chromium novo com contexto em
  memória (`newContext`): IndexedDB, `localStorage` e preferências nascem vazios e morrem com a
  sessão. Nada é escrito no perfil do navegador do criador.
- **Não fecha o que não é dela.** O `stop` fecha pelo daemon (que encerra os filhos dele: Vite e
  Chromium). Pid lido do arquivo nunca é morto sem identidade confirmada: o daemon declara os
  próprios pids no `GET /ping` (rota barata, sem tocar na página, com o token da sessão) e só
  esses podem ser encerrados se o fechamento normal falhar. Pid reciclado de sessão morta,
  arquivo inválido e Vite órfão sem identidade são relatados, nunca mortos no escuro.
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
  atende `GET /ping`, `GET /status`, `GET /inspect`, `POST /act`, `POST /wait`, `POST /step`, `POST /perf`, `POST /screenshot`, `POST /stop`.
- `tools/agent/client.ts` — o cliente local que a CLI usa para falar com o daemon, com diagnóstico
  distinto para timeout, conexão recusada e token recusado.
- `tools/agent/limits.ts` — as faixas declaradas de cada limite (viewport, seed, hold, times,
  timeout, step, perf, limit…), numa fonte só: a CLI recusa fora da faixa com `USAGE` antes de
  qualquer efeito colateral e o daemon recusa o mesmo pedido direto, sem grampear em silêncio.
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
| `agent inspect [--section view,world,ui,runLog] [--limit N] [--entity <id>]` | Além do que já lia, devolve as **seções** da inspeção; `--entity` filtra cada seção para só a entidade com aquele id/item/name (`--id` continua sendo a sessão). |
| `agent dev <import\|overrides\|clear-overrides\|hour\|camera\|travel> [--arg <texto\|json>] [--file <arquivo>]` | Ajustes de teste, só em sessão com `--deterministic` (`?teste=1`): as mesmas funções do painel DEV. `import --file partida.json` abre a partida de teste descartável no lugar da partida atual (é assim que a cena de teste com tela recebe a casa mobiliada e a mochila); `overrides --arg '{"sky":"rain"}'` força céu, calor, vento, maré, lua e meteoros; `clear-overrides` limpa; `hour --arg 17.5` põe o relógio na hora; `camera --arg <morador>` mira a câmera e seleciona a pessoa; `travel --arg <mapa>` vai para outro mapa do projeto pelo mesmo `travelTo` de quem joga (é assim que a cena de dois mapas deixa o segundo andando sozinho). Ajuste que a página recusa (`{error}`) sai com código diferente de zero. Sem `?teste=1` a página recusa (`NO_TEST_MODE`, código 12). |

### Seções de `inspect` (somente leitura)

- `view` — câmera (`x`, `y`, `zoom`, alvo), caixa do mapa na tela, tamanho do tile, mapa atual e quem
  está **selecionado** (`selected`).
- `world` — mapa atual, quem é o jogador, dia/hora do jogo e cada pessoa: `id`, nome, `x`, `y` e
  o que está fazendo (`activityOf`).
- `ui` — tela de título presente, botões com retângulo e `disabled` (inclui `[data-testid]`),
  a **classe** do botão (`cls`: a janela de construir tem dois "Construir" — o da barra e o do
  projeto —, e é a classe que diz qual é qual; o clique continua por posição) e o papel de botão
  (`role`, para o botão só de imagem, sem texto nem nome acessível: o rosto do morador na lista),
  diálogos abertos
  (`dialog[open]`), janelas do jogo (`.gh`, ex.: Configurações, Pausa), recado
  do topo (`#message`), o aviso do topo que está na tela agora (`notice`, título e detalhe) e um
  trecho do texto da tela.
- `runLog` — resumo e entradas do log da partida.

`--limit N` corta listas compridas e põe a conta em `_cut` (`caminho → {shown, total}`).
`--entity <id>` mantém só os objetos cujo `id`, `item` ou `name` casa (em qualquer profundidade;
o objeto que casa volta inteiro, os ancestrais só com o caminho até ele), conta os itens de lista
removidos em `_entity.cut` e devolve seção sem a entidade vazia com `_entity.found=false`, sem
derrubar as outras; lista na raiz da seção vira `{_entity,items}`. O filtro atravessa CLI →
`tools/agent/limits.ts` → daemon `GET /inspect?entity=` → `freedomInspect` → `InspectRegistry`.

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

## Fase 3 — gravação, replay e determinismo (31/12/2026)

### Gravar uma sessão

`agent start … --record <pasta>` (opcionalmente com `--seed N`) grava, e ao `agent stop` a pasta
fica com:

| Arquivo | O que é |
|---|---|
| `manifest.json` | Projeto, hash do projeto, versão do motor, semente, modo, tela, navegador, **linha do tempo das ações** (`at` em ms, tipo e parâmetros), **checkpoints** (após cada `step`: turnos e hash do estado), erros, contagem de eventos, arquivos gerados. `finalized:true` quando fechou completo; um manifest preliminar é escrito antes para não se perder tudo se o processo cair. |
| `video.webm` | Vídeo da sessão (Playwright). **Não tem áudio** — o manifest diz isso em `audio.recorded:false`; som do jogo não entra no arquivo. |
| `trace.zip` | Trace do navegador (Playwright tracing: telas, snapshots do DOM, rede). Abre em `npx playwright show-trace trace.zip`. |
| `events.jsonl` | Uma linha por evento: `console` (nível e texto), `pageerror`, `requestfailed`, `action` (as mesmas ações da linha do tempo), tudo com `at`. |

Só grava a sessão pedida: não há gravação contínua, de tela nem de conteúdo pessoal.

### Modo de teste: tempo explícito e mesmo mundo

- `agent start … --seed N` abre o jogo com `?seed=N`: o `Game` passa a sortear com
  `seededRandom` (`packages/core/rng.ts`, mulberry32) — a mesma semente dá o mesmo mundo.
- `agent start … --deterministic` (implica uma semente, padrão 1) abre com `?teste=1`: o jogo
  **não anda sozinho** (o relógio de turnos é desligado) e o andar do jogador acontece dentro do
  turno, em tempo fixo (`TICK_MS`). O tempo só avança com:
- `agent step <N>` — passa N turnos na hora e devolve o `hash` do estado (o `save` inteiro
  resumido em 64 bits por `digest`; sem imagem, sem renderização).
- Para segurar uma tecla entre passos: `agent key <tecla> --down` … `agent key <tecla> --up`.
- `agent inspect --section teste` mostra `deterministic`, `seeded`, `seed` e o hash atual.

**Fontes que ainda não seguem a semente** (declaradas em `rng.ts` e no manifest, não escondidas):
`weather.ts`, `lightning.ts`, `events.ts`, `title-screen.ts`. O que é semeado hoje é o sorteio do
`Game`; o replay idêntico vale para o que o estado lógico usa.

### Replay

`agent replay <pasta|manifest.json>` abre uma sessão nova com o mesmo projeto, semente e modo de
teste (`--deterministic`), reaplica a linha do tempo (cliques pelo nome do botão ou por pixel,
teclas, arrastos, roda, toque, esperas e `step`) e **compara o hash do estado em cada
checkpoint**. Iguais → sai 0; alguma diferença → sai **13 (`REPLAY_DIFF`)** e lista qual
checkpoint diferiu, com o hash gravado e o do replay. Gravação sem `--deterministic` não tem
replay comparável: o comando recusa e explica ("o tempo anda pelo relógio").

### Evidência (31/12/2026, PC do criador, `examples/demo/demo.freedom.json`)

Cenário gravado (`grav2`): clicar "Novo jogo" → esperar "Começar" → clicar "Começar" → esperar
`playing` → `key ArrowRight --down` → `step 30` → `key ArrowRight --up` → `step 10`. Pastas
geradas: `manifest.json` (8 ações, 2 checkpoints, `finalized:true`), `video.webm`, `trace.zip`,
`events.jsonl` (0 erros).

- **Duas sessões seguidas** (grav1 e grav2, semente 42) deram os **mesmos hashes**:
  `1jgr4sl.umj7rn` (após 30 turnos com a tecla segurada) e `nug1m7.tue4ct` (após 10 turnos
  parado) — e o Jogador foi de x=3 para **x=15**, hora do jogo 8,0 → 8,2.
- `agent replay grav2` → "Checkpoints comparados: 2 · iguais: 2 · diferentes: 0", saída 0.
- `agent replay grav2b` (cópia com o 2º hash trocado à mão) → "iguais: 1 · diferentes: 1",
  "#2 DIFERE gravado hash-adulterado-000 · replay nug1m7.tue4ct", saída **13**.

## Fase 4 — QA visual, desempenho e diagnóstico (31/12/2026)

### Comparar a tela com a baseline

`agent visual --name <nome> --dir <pasta> [--update] [--tolerance 0.002] [--threshold 32] [--out arq.json]`

- Tira a foto da tela inteira (HUD, menus e canvas) contra `<pasta>/<nome>.png`.
- **Baseline que falta é criada** e a resposta diz isso (`created:true`, `baselineApproved:false`):
  nada é aprovado escondido. `--update` troca a baseline de propósito.
- Compara pixel a pixel com `tools/agent/png.ts` (PNG lido, escrito e comparado em TypeScript,
  sem biblioteca nova): um pixel conta como diferente se algum canal variar mais que `--threshold`
  (0–255); passou de `--tolerance` (fração de pixels, padrão 0,2%) o teste **falha** com a saída
  **14 (`VISUAL_DIFF`)**.
- Sempre grava `<nome>.actual.png` e `<nome>.diff.png` (base apagada com os pixels diferentes em
  vermelho). Na falha, salva junto um pacote de diagnóstico e diz onde.
- Baseline é por plataforma, renderizador, janela e semente: guarde cada conjunto na sua pasta e
  aprove a imagem olhando (o teste visual não substitui a revisão humana nem a inspeção de estado).

### Desempenho

`agent perf [--seconds N] [--out arq.json]` mede, na sessão aberta: FPS, tempo de quadro (média,
p50, p95, p99, pior), quadros longos (>50 ms), trabalho por segundo (delta dos contadores do
motor: `draws`, `repaints`, listas de mundo, itens, terreno pintado, cópias da simulação, etc.),
tempo de abertura (`bootMs`), pixels de canvas, pilha (`heap`, quando o navegador informa) e o
renderizador. Em `--headless` o desenho é por software: os números são **referência
reproduzível**, não benchmark de GPU real — e o comando diz isso na própria resposta.

### Diagnóstico

- `agent diagnose [--out <pasta>]` grava `diagnose.json` (inspeção completa com todas as seções,
  medição curta de quadro, status, últimas 20 linhas do log da partida, erros) e `screen.png`.
- **Ao falhar, o agente já salva um diagnóstico sozinho**: numa espera que estoura (`TIMEOUT`) e
  numa diferença visual (`VISUAL_DIFF`), em `%TEMP%/freedom-agent/diag/<quando>-<motivo>`, e o
  erro diz onde. Nada de segredo entra nele: só estado de jogo, contadores e a foto da sessão.
- No CI (`.github/workflows/benchmark.yml`), o smoke do agente roda depois do benchmark:
  `doctor --no-browser`, `agent start … --deterministic --seed 1`, `inspect`, `step 3`,
  `perf --seconds 3 --out agent-perf.json`, `stop`; em falha, `diagnose`; os artefatos sobem
  junto (`agent-perf.json`, `agent-diagnose`).

### Evidência (31/12/2026, PC do criador, `examples/demo/demo.freedom.json`, semente 7)

1. `visual --name inicio` → "Baseline criada" (sem comparar).
2. `visual --name inicio` de novo → **0,000% dos pixels diferem (0 de 921 600)**, saída 0.
3. `wheel -240` (zoom) e `visual` outra vez → **30,831% diferem (284 139 de 921 600)**, saída
   **14**, `inicio.diff.png` mostrando bonecos e terreno deslocados, diagnóstico salvo sozinho em
   `freedom-agent/diag/<quando>-visual`.
4. `perf --seconds 2` (headless, SwiftShader): 22,3 FPS · quadro médio 44,8 ms · p50 50,0 · p95
   50,1 · p99 83,3 · pior 83,3 ms · 6 quadros longos de 46 · boot 7 846 ms · canvas 1 632 288 px ·
   pilha 48 MB · por segundo: `draws=27`, `repaints=12`, `worldItems=2340`, `charactersListed=54`.
5. `diagnose --out diag1` → `diagnose.json` + `screen.png`.

## Fase 5 — cenários dentro de um jogo de verdade (31/12/2026, em andamento)

Na fase 5 o agente sai da fixture genérica: os **cenários de aceitação moram no repositório do
jogo** (`Projects/<id>/tests/agent/`), não no motor, e usam a mesma porta que uma IA teria
(`node tools/freedom.ts …`, sempre `--json`). O primeiro jogo a passar por eles é a ilha
(Tidepaws): lá estão `novo-jogo`, `simulacao-longa` (300 turnos com semente), `save-carregar`
(pausa, slot manual, cancelar, título, continuar, carregar pelo slot) e `rotinas` (ordem pelo
caminho do jogador, fila de duas tarefas, a falta de ferramenta e a ordem que sai da fila depois
da espera). Faltam mercado, construção/interiores e eventos ambientais — cada um no mesmo formato,
sem inventar comportamento que o jogo ainda não tem.

Jogar um jogo de verdade achou sete coisas no agente, já corrigidas aqui:

| Achado na ilha | Correção no motor |
|---|---|
| A barra do jogo é feita de ícones sem texto: "Construir", "Moradores (N)", "Loja (L)" não apareciam na seção `ui` | A seção `ui` publica `label` (aria-label ou title) e mantém o botão só de ícone na lista |
| `agent click --text "Sair"` caía em "Sair para o início" e respondia que deu certo | O nome **exato** vem primeiro; dois ou mais botões com o mesmo nome saem com `AMBIGUOUS` (código 8) e a lista, em vez de clicar no errado |
| `agent wait --timeout 60000` virava "sessão não respondeu": o cliente desistia aos 30 s | O cliente espera o `--timeout` pedido (com folga) antes de acusar sessão fechada; `step` também ganhou prazo maior |
| Voltar ao título recarrega a página e a espera morria no meio da navegação | A espera continua tentando enquanto a página navega |
| Num mapa maior que a tela, `click --world`/`drag --world` mandava o clique para **fora da janela** (o pixel saía do centro da caixa com a câmera, e o `.world` da ilha é do tamanho do mapa inteiro) | `freedomScreenOf` converte pela caixa do mapa (`.world`): `x = left + wx * largura/colunas`; ponto do mapa é contínuo, então o centro da célula é `x+0,5, y+0,5` |
| Botão da faixa de ordem (só ícone) não clicava pelo nome: o último recurso do clique procurava só `innerText` | O último recurso olha também `aria-label` e `title` |
| O jogo não abria (perfil de progressão reprovado pela página e, depois, uma variável usada antes de existir) e o agente só dizia "O jogo não terminou de carregar em 60 s", com o texto da tela já sem o motivo: a página mostra o erro em `#message` por poucos segundos e limpa | `agent start` guarda a primeira mensagem passageira da página e o último erro do console e os mostra na falha de carregamento (`aviso da página: …`, `último erro: …`) |

O que a ilha ensinou sobre **como dirigir um jogo** (vale para qualquer cenário):

- O controle principal do jogo pode ser só de ícone: clique pelo nome acessível, não por texto.
- Teclas e cliques são ignorados durante fade e cenas: `P` (pausa) logo depois de pular a cena
  não abre nada — o cenário insiste algumas vezes, como uma pessoa faria.
- Quem começa a partida muda com a semente: o cenário lê `playerId` da seção `world` em vez de
  supor um morador.
- Depois de "Continuar", o mapa leva alguns segundos para ficar pronto: espere o mundo
  (`hour` num número e o jogador na lista) em vez de ler a seção uma vez só.

## Limites desta fase

- **Sem painel visual de depuração novo**: entidades, caminhos e colisões já aparecem no painel
  DEV do Studio; o overlay só para o agente ficou para depois. A inspeção de estado (`inspect`)
  é a via de leitura hoje.
- **O teste visual não substitui a revisão humana**: baseline aprovada é decisão de quem olha; e
  comparação de imagem não diz se o jogo está certo (para isso há `inspect`, `world`, `replay`).
- **Replay idêntico só em modo controlado** (`--deterministic` + `step`). Em partida normal o
  tempo anda pelo relógio e o replay não é comparável; e o que o estado do jogo ainda sorteia
  fora da semente (clima, relâmpago, eventos, título) pode divergir.
- **Vídeo sem áudio**: o navegador não captura som; `audio.recorded` é sempre `false`.
- **Entrada emulada não é controle físico**: teclado, mouse e toque são entradas reais do
  navegador, mas não substituem testar um controle de verdade (o `Input` da engine também lê
  gamepads; o agente ainda não). `tap` precisa de `--touch` na sessão; sem isso cai para clique.
- **Nada de estado mutado por fora**: só entram ações de jogador (tecla/clique/arrasto/roda/toque)
  e só sai leitura; o `step` só existe com `--deterministic`.
- Um projeto fora da pasta do FreeDOM não é servido pelo Vite (o `play.html` exige o mesmo
  endereço).

## Conhecimento cirúrgico para IA (01/01/2027)

A CLI ganhou uma camada local, offline e sem dependência nova (`tools/agent/knowledge.ts`), reutilizando
TypeScript, Zod e Playwright já declarados. O índice incremental mora em `.local/freedom-code-index.json`
(fora do Git), reparseia só arquivos cujo hash mudou e exclui `Projects/`, backups, biblioteca, builds,
temporários e binários. Ele não é fonte de verdade: código, schemas e testes continuam mandando.

```bash
node tools/freedom.ts context notificações --limit 8 --tokens 2500 --json
node tools/freedom.ts context notificações --limit 12 --fields path,responsibility --compact
node tools/freedom.ts code find taskSlotsOf --json
node tools/freedom.ts code read Game.taskSlotsOf --json
node tools/freedom.ts code references taskSlotsOf --json
node tools/freedom.ts code impact Game.addTask --json
node tools/freedom.ts code outline packages/core/game.ts --json
node tools/freedom.ts code read Game --lines 2000-2040 --json
node tools/freedom.ts code outline packages/core/game.ts --fields name,line --compact
node tools/freedom.ts code outline packages/core/game.ts --parts symbols --fields name,line --compact
node tools/freedom.ts query resident --project <arquivo> --lists full --compact
node tools/freedom.ts project inspect <arquivo> --fields id,title,scene,recipes --compact
node tools/freedom.ts code index --json        # --full força reparse
node tools/freedom.ts query item machado --project Projects/<id>/<jogo>.freedom.json --json
node tools/freedom.ts query recipe --project <arquivo> --requires madeira --json
node tools/freedom.ts query item --project <arquivo> --fields price,category --limit 200 --json
node tools/freedom.ts edit item tenda --project <arquivo> --set price=700 --dry-run --json
node tools/freedom.ts edit item tenda --project <arquivo> --set price=700 --apply --json
node tools/freedom.ts edit batch --project <arquivo> --ops operacoes.json --dry-run --json
node tools/freedom.ts edit progression itemPrices --project <arquivo> --set maca=12 --dry-run --json
node tools/freedom.ts edit progression offers.maca --project <arquivo> --set price=12 --apply --json
node tools/freedom.ts edit progression buildings.casa --project <arquivo> --set hours=6 --dry-run --json
node tools/freedom.ts edit progression milestones.list.0 --project <arquivo> --set day=3 --dry-run --json
node tools/freedom.ts edit progression batch --project <arquivo> --ops operacoes.json --dry-run --json
node tools/freedom.ts edit undo --project <arquivo> --json
node tools/freedom.ts test affected --json
node tools/freedom.ts test fishing --json
node tools/freedom.ts benchmark --project <arquivo> --repeat 5 --out medicoes --json
node tools/freedom.ts benchmark compare medicoes/benchmark-<antes>.json medicoes/benchmark-<depois>.json --json
```

**Resposta magra (`--compact`).** A resposta JSON sai recuada em 2 espaços, o que a deixa 29% a 60%
maior que o mesmo conteúdo sem recuo. `--compact` (implica `--json`, vale em qualquer comando,
inclusive no help e no erro; com valor é erro de uso) escreve o JSON numa linha só — é o tamanho que
uma IA lê de verdade. Sem `--compact`, a saída é byte a byte a mesma de antes. Medido no jogo real:
contexto 17.757 → 12.646 bytes, consulta de 200 itens 136.152 → 81.939, consulta de 3 mapas
27.530 → 11.124, inspeção da partida inteira 34.130 → 15.567, seção `progression` 16.068 → 7.063.

**Contexto por campos (`context --fields`).** Os campos de uma linha do contexto — `path`, `score`,
`bytes`, `estimatedTokens`, `responsibility`, `symbols`, `headings`, `tests`, `imports`, `importers` —
projetados com o mesmo formato e as mesmas recusas do `query --fields` (caminho com ponto e índice
valem: `symbols.0.qualified`; teto de 20 campos; `__proto__`/`constructor`/`prototype` recusados
nomeando). Campo que não existe em nenhum arquivo mostrado volta em `unknownFields`, e o corte
(`_cut`) é o mesmo com ou sem projeção. Medido no jogo real: 12.644 bytes do contexto inteiro →
2.530 com `--fields path,responsibility` (5× menor) e 7.689 com `symbols`.

**Pedaço do símbolo (`code read --lines A-B`).** A leitura de símbolo devolve o símbolo inteiro e
corta em `--chars` (padrão 12.000 caracteres): num símbolo de milhares de linhas — a classe `Game`
de `packages/core/game.ts` tem 4.511 linhas — o meio dele fica fora de alcance, porque subir
`--chars` traz o símbolo inteiro e o corte já não diz o resto. `--lines A-B` lê só as linhas pedidas,
em linhas do arquivo (as mesmas de `line`/`endLine` do `code outline`), e a resposta traz `_slice`
`{asked, from, to, clamped, symbol}`: faixa maior que o símbolo é presa a ele com `clamped:true`,
faixa que não toca o símbolo é erro nomeando onde ele está (`NOT_FOUND`), e `--chars` continua
valendo dentro do pedaço (`truncated`). Faixa mal formada, invertida, zero, negativa ou sem valor é
erro de uso (`USAGE`) em `parseLineRange`; `--lines` em outra sub-ação do `code` é recusado pelo
nome. Sem `--lines`, a saída é a de antes, byte a byte (nenhum `_slice`). Medido: 40 linhas do meio de
`Game` custam 2.654 bytes (2.815 impressos) contra 13.548 do símbolo inteiro cortado no teto.

**Mapa do arquivo por campos (`code outline --fields`).** O mapa de `packages/core/game.ts` sai com
100.013 bytes (646 símbolos com assinatura) e é o maior arquivo indexado do motor. `--fields` projeta
cada símbolo nos campos pedidos, do símbolo inteiro do índice (por isso `name` e `doc` também
valem, além de `qualified`, `kind`, `line`, `endLine`, `signature`, `exported`), com o mesmo formato e
as mesmas recusas do `query --fields` (caminho com ponto e índice, teto de 20 campos, nome de
protótipo recusado); campo que não existe em nenhum símbolo mostrado volta em `unknownFields`. O
envelope do mapa (imports, exports, headings, tests, importers) não é projetado e continua igual.
Medido no mesmo arquivo: `--fields name,line` → 31.961 bytes (56.263 impressos), um terço do mapa
inteiro.

**Partes do mapa (`code outline --parts`).** O mapa do maior arquivo do motor carrega a lista de
imports com todos os nomes que ele traz (8.926 bytes dos 31.961 que sobram com `--fields name,line`).
`--parts symbols,imports,exports,headings,tests,importers` escolhe o que vem no mapa — sem a opção
vêm todas, na ordem de sempre. Parte desconhecida é USAGE nomeando as que valem; `--fields` sem
`symbols` nas partes é USAGE (a projeção é dos símbolos) e `--parts` fora do `code outline` também é
recusado pelo nome. Medido no mesmo arquivo: `--parts symbols --fields name,line` → 21.215 bytes
(38.032 impressos), contra 31.961 do mapa por campos e 100.013 do mapa inteiro.

**Listas grandes (`--lists`).** Consulta, contexto e mapa do arquivo passam as listas pelo
sanitize: base64 vira marcador, texto longo corta com `…`, e lista grande agora vem **resumida em vez
de cortada em silêncio**. Antes, lista de objetos era cortada em 80 itens sem avisar — a consulta de
moradores do jogo real trazia 80 quadros por sprite (49.104 dos 64.803 bytes da resposta) e o mapa
trazia 80 de 7.302 curvas e 80 de 2.855 props, calado. `--lists summary` (o padrão) resume lista de
objetos a partir de 20 itens e lista de primitivos a partir de 80 em `_summary {_summary, length,
sample}`: diz quantos itens são e mostra 3 de exemplo (12 nos primitivos). `--lists full` devolve a
lista inteira (no jogo real os 3 mapas completos dão 1,2 MB, por isso o padrão é resumir); valor
fora dos dois modos é USAGE nomeado. Medido no jogo real: consulta de moradores 64.803 → 20.952
bytes (−68%), consulta de 3 mapas 11.091 → 3.694 (−67%), consulta de item, receita e construção com
0% (não têm lista grande).

**Projeto já validado em cache (velocidade).** Abrir o projeto do jogo custa ~700 ms num processo
novo, quase tudo validação (medido: ler 105 ms, parse 164 ms, `validateWorkspace` 490–700 ms,
clone 115 ms, hash 85 ms). `loadProject` passou a guardar o projeto já validado em
`<motor>/.local/project-cache` (o mesmo `.local` do índice, fora do Git; ~62 MB por projeto
grande) e só usa quando o arquivo é o mesmo: tamanho e data de alteração batem (caminho rápido,
sem ler 20 MB) ou, se o carimbo mudou, o hash do texto confere — conteúdo igual continua valendo,
conteúdo diferente descarta e revalida do zero (é o que garante que editar, desfazer ou trocar o
arquivo nunca devolva resposta velha; o perfil de progressão invalida do mesmo jeito). Projeto
pequeno (menos de 1 MB, `LIMITS.projectCache`) não usa cache: validar custa menos que ler o cache.
`FREEDOM_NO_CACHE=1` desliga o cache para medir antes/depois. Medido no jogo real, mesma máquina,
`--repeat 5`, mediana, com e sem cache: consulta de item 321 → 139 ms (−57%), consulta de 200
itens por campos 312 → 142 (−55%), moradores 318 → 135 (−58%), 3 mapas 394 → 120 (−70%), edição
dry-run 520 → 426 (−18%), lote 542 → 538 (a edição ainda valida o estado novo inteiro antes de
gravar, então o ganho ali é só o da leitura), progressão 378 → 308 (−19%).

**Resumo do projeto por campos (`project inspect --fields`).** O resumo inteiro tem 6.724 bytes e
5.992 deles são a lista de 20 módulos (descrição, nota, dependências). `--fields id,title,scene,
recipes` projeta o relatório com o mesmo formato e as mesmas recusas do `query --fields` (caminho
com ponto vale: `scene.width`) e o desconhecido em `unknownFields`: 677 bytes (−90%). `--fields`
no `project validate` é USAGE nomeado.

**Referências da edição resumidas.** Cada operação de `edit`/`edit batch` traz `references` (onde o
id aparece no projeto: receitas, presentes, pedidos, regras). Com mais de 10 caminhos
(`LIMITS.listsSummary.referencesFrom`) a lista vira `_summary {length, sample}` com 3 exemplos, e
`--lists full` traz inteira: edição de um item 1.740 → 705 bytes (−59%) e lote de 4 itens 3.366 →
1.623 (−52%).

Coleções de `query/edit`: item, building, resident, recipe, milestone, animal, dialogue, map, offer
(plural também). Habilidade (`skill`) não é coleção de projeto: o catálogo de habilidades mora em
código (`packages/core/abilities.ts`), então `edit skill ...` recusa como coleção desconhecida
nomeando as válidas, em vez do antigo "não encontrado" para um `settings.abilities` que o schema
nem aceita. Filtros: `--category`, `--milestone`, `--trait`, `--requires`, `--where campo=valor`,
`--limit`. `--fields price,category` projeta só os campos pedidos de cada linha (caminho com ponto e
índice de lista valem: `profile.traits`, `entities.0.name`; a chave que volta é o próprio caminho, o
valor vai sanitizado e o teto de 20 campos por consulta mora em `tools/agent/limits.ts`, recusado
nomeando em vez de cortado). Com `--fields` a linha traz `id` e os campos pedidos; a origem (`origin`,
de onde vem o valor efetivo) só volta se for pedida na lista (`--fields origin,price`), porque o mesmo
caminho de arquivo repetido em cada linha era 57% de uma lista de 200 itens (15.816 de 27.807 bytes
no jogo real: a consulta de 200 itens só com preço e categoria caiu de 29.597 para 11.963 bytes
compactos, −60%); sem `--fields` a linha traz `id`, `origin` e `data` (as listas grandes seguem o
`--lists`, acima). Campo que não existe em nenhuma linha mostrada volta em `unknownFields`,
para erro de digitação não virar lista vazia calada; id que não existe volta com `suggestions` (até 8
ids próximos, sem acento nem caixa) — id que existe mas o filtro tirou não sugere. O corte é sempre
avisado em `_cut` `{shown, total, truncated}` e `--limit` vale até 200, sem corte escondido.
A leitura interna pode abrir o JSON inteiro, mas a saída omite base64/binário, resume listas
grandes (mapa) e corta com `_cut`. Se houver `progression.json` ao lado ou em `media/`, a consulta usa o
valor efetivo e informa a origem; `edit` recusa gravar na base um campo que a progressão sobrescreve.
Edição é dry-run por padrão, valida schema/referências, grava atômico com hash de concorrência e guarda
undo da última edição fora do projeto. Formatação JSON é normalizada ao aplicar; confira o diff no dry-run.
Lote multi-entidade: `edit batch --ops operacoes.json`, onde o arquivo é uma lista de
`{"kind":"item","id":"tenda","set":{"price":700}}` (`collection` também vale; `set` aceita objeto,
lista de `"campo=valor"` ou pares). Todas as operações caem sobre um clone e validam antes de gravar:
coleção/id inexistente ou campo repetido na mesma entidade recusa o lote inteiro nomeando a operação,
sem gravar nada. `--apply` grava uma vez só e guarda um undo que restaura o lote inteiro; o teto de
operações por lote mora em `tools/agent/limits.ts` (`editBatchOps`) e passar dele é erro, não corte.
Perfil de progressão (`progression.json` ou `media/progression.json`, ou `--progression <arquivo>`)
edita-se granular com `edit progression <caminho> --set campo=valor`, sem abrir o JSON inteiro:
seções `milestones`, `inventory`, `buildings`, `offers`, `itemPrices`, `starterProps`, `guide`
(`version` não é editável; `null` não apaga chave; id novo só se existir na base). Mesmo padrão do
edit da base: dry-run padrão com diff compacto, `--expect-hash` sobre o hash do arquivo do perfil,
validação do schema do perfil mais `applyProgression` sobre a base antes de gravar, gravação
atômica só do perfil e um undo (`edit undo` sem `--progression` desfaz a edição mais recente entre
base e perfil). Lote de progressão é `edit progression batch --ops` com lista de
`{"path":"offers.maca","set":{"price":12}}`, tudo-ou-nada com o mesmo teto; lote misto
base+perfil é recusado nomeando o motivo, porque dois arquivos quebram o tudo-ou-nada. Editar o
perfil não muda save nem origem de desbloqueio: só valores autorais do perfil.

`benchmark` mede as tarefas de referência do fluxo (contexto, busca/leitura de código,
validação, consulta inteira, consulta enxuta por campos e edições dry-run de entidade, lote e
perfil) repetindo cada uma `--repeat` vezes (padrão 3, teto em `limits.ts`) e devolvendo mediana
de ms, bytes de saída e tokens estimados por tarefa, mais o tamanho de despejar projeto+perfil
inteiros como teto de referência. Cada tarefa traz dois tamanhos: `outputBytes` (JSON compacto,
comparável com medições antigas) e `printedBytes` (o que a CLI escreve com `--json` recuado, mais
a quebra de linha final — o tamanho lido de verdade quando não se pede `--compact`), com
`estimatedTokens`/`printedEstimatedTokens` como caracteres/4; os totais somam os dois. A tarefa
`queryFields` mede a lista de 200 itens só com preço e categoria (`--fields price,category`);
`queryResidents` mede a consulta de moradores (o resumo das listas); as tarefas `codeReadSlice` (40
linhas do meio do maior símbolo do repositório, pelo `--lines`), `codeOutlineFields` (mapa do
arquivo com mais símbolos, por `--fields name,line`) e `codeOutlineParts` (o mesmo mapa só com os
símbolos) medem os cortes das partes 3 e 4 — 16 tarefas no total. As tarefas de consulta e de
edição abrem o projeto pelo `loadProject`, então o ms delas inclui o cache da parte 5 (a primeira
rodada de uma máquina sem cache paga a gravação uma vez; `FREEDOM_NO_CACHE=1` mede sem ele).
Só leitura e dry-run no projeto/perfil. Sem `--out`, nada grava;
com `--out <pasta>` salva `benchmark-<data-hora>.json` nessa pasta (o `doctor` salva
`doctor-<data-hora>.json` do mesmo jeito) e com `--out <arquivo.json>` salva nesse nome
exato, recusando antes de medir se ele já existir: medição anterior nunca é sobrescrita
(gravação exclusiva; colisão na pasta ganha sufixo) e a resposta traz `savedTo` e
`measuredAt`. Tarefa sem dado no projeto volta pulada com o motivo. Duas medições
salvas comparam-se com `benchmark compare <antes.json> <depois.json>`: só leitura,
delta/delta % por tarefa e nos totais (ms, bytes, tokens estimados), regressão
destacada, tarefa pulada ou só de um lado com o motivo e sem delta inventado,
percentual de base zero como `null` e aviso quando plataforma, `--repeat` ou projeto
diferem; a lista de tarefas diferente (uma tarefa só de um lado, ex.: `queryFields` numa
medição antiga) também gera aviso, porque o total somaria coisas diferentes, e o tamanho
impresso (`printedBytes`) só entra na comparação quando as duas medições o têm — medição
antiga não vira número inventado; arquivo que não é medição de benchmark (ex.: doctor) é
recusado nomeando o campo. Protocolo de comparação no PC e com modelo econômico: `docs/AI_WORKFLOW.md`.

Inspeção de sessão ganhou seções somente leitura: `residents`, `inventory`, `tasks`, `relationships`,
`visitors`, `construction`, `economy`, `progression`, `crops`, `animals`, `climate`, `routines`, além de
`view`, `world`, `ui`, `runLog`, `progressionMetrics`, `teste`. Use `--section`, `--limit` e
`--entity <id>` quando só uma entidade interessa; não peça tudo por hábito. O olhar completo não
repete bloco: as métricas do perfil vinham iguais em `progression.data.metrics` e na seção
`progressionMetrics` (2.452 bytes), e `page.runLog` repetia o resumo que já vem inteiro na seção
`runLog`. Quando as duas partes vêm juntas, a cópia sai e a resposta diz o que saiu em `dedup`;
pedir só uma delas devolve tudo como antes. Medido numa sessão real: olhar completo 15.560 → 12.448
bytes (−20%).

**Multi-mapa (P138):** a seção `maps` lista **todos** os mapas do projeto — `id`, `active`, `state`
(`active` na tela, `idle` andando por trás, `unvisited` nunca pisado), `tick` (último turno do
simulado), `lastTick` (hora do relógio único em que ele andou pela última vez), `behind` (quantos
turnos deve), `people`, `orders` (ordens ativas ou na fila), `objects`, `crops` e `animals`. É só
leitura: pedir `maps` não constrói mapa nem move nada. Ver `docs/MULTIMAP.md`.

`doctor` agora também confere TypeScript e sessões mortas, devolve `solution` acionável por falha e o
navegador pode vir do Playwright, do PATH ou de Chrome/Chromium/Edge/Brave instalados, sem caminho fixo.
`agent status` só limpa o registro de sessão com morte confirmada (conexão recusada), sem matar pid do arquivo. MCP continua opcional e posterior: a CLI é a autoridade.

## Endurecimento do Agent (01/01/2027)

Parser, limites, arquivo de sessão, ciclo de vida e diagnóstico foram endurecidos sem mudar o
contrato de uso: valor com segundo `=` é preservado (`--set=price=700`), flag booleana com valor
(`--json=false`) é erro de uso, opção não engole a flag seguinte, opção repetida recusa (só
`--set`/`--where` acumulam) e `--` encerra as opções. Limite fora da faixa declarada em
`tools/agent/limits.ts` é `USAGE` na CLI antes de qualquer efeito colateral e recusa no daemon,
nunca grampeado em silêncio; zero explícito é zero. O arquivo de sessão é gravado de forma
atômica (temporário + rename, 0600 no POSIX), atualizado relendo o arquivo (um lado não apaga o
pid do outro), validado campo a campo na leitura, com id em formato fechado sem travessia de
caminho; arquivo inválido aparece no `status` sem autorizar matar pid. O fechamento do daemon é
idempotente e com prazo por etapa, a falha de abertura desfaz o que já subiu, e sessão sem
contato autenticado por 12 h se fecha sozinha. Timeout, conexão recusada e token recusado têm
códigos e mensagens distintos (10, 5 e 15). Cobertura em `tests/agent-hardening.test.ts`.
