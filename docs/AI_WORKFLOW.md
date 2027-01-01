# Fluxo de IA econômico — estado e medições

Objetivo: qualquer IA, inclusive modelo econômico, gastar inteligência no problema, não procurando
arquivos, relendo documentação, repetindo testes ou adivinhando dado que o motor pode fornecer.
Sem API paga para operação determinística, sem dependência nova, sem editor obrigatório.

## Entrada curta

Para capacidade nova, buscar no catálogo interno e no índice Phaser; depois `npm run phaser:references -- --external <termos>` (offline, curado, compacto). [Referências externas](REFERENCIAS-EXTERNAS.md) complementam a busca, sem substituir capacidades existentes, sem instalar dependências ou copiar jogos/assets. [Missão AI-first complementar](PROMPT_AI_FIRST_PRODUCAO.md) contém gates aprovados.

1. Leia `AGENTS.md` (regras) e rode `node tools/freedom.ts context <domínio> --json`.
2. Abra só símbolo/trecho com `code read`, impacto com `code impact`, dado com `query`.
3. Altere dado com `edit <coleção> <id> --set campo=valor --dry-run`, confira o diff e só então
   `--apply`; vários de uma vez com `edit batch --ops operacoes.json` (tudo-ou-nada, um undo só) e
   valor que vem do perfil com `edit progression <caminho> --set campo=valor` (lote só de perfil
   com `edit progression batch --ops`; lote misto base+perfil é recusado). Nunca despeje o JSON
   inteiro no contexto. Código com edição cirúrgica; valide `test affected`.
4. Para jogar/inspecionar, `doctor`, `agent start`, `agent inspect --entity <id>` para uma entidade
   (ou `--section ...` para uma seção), `agent stop` conferindo que não sobra processo.
5. Suíte completa + build só em integração/publicação, ou quando o impacto pedir.
6. Para testar um pedaço de mundo sem tocar no jogo: `scene ops` (o que a cena monta), `scene plan`
   (dry-run), `scene run` (monta, roda no Agent, fotografa e descarta) — `docs/TEST_SCENE.md`.

## Estado por fase (01/01/2027)

| Fase | Estado | Evidência/limite |
|---|---|---|
| 0 Medição | feita nesta máquina | `benchmark [--project <arquivo>] [--repeat N] [--out <pasta\|arquivo.json>] --json` mede as tarefas de referência (contexto, busca/leitura de código, validação, consulta, edições dry-run de entidade/lote/perfil) com mediana de ms, bytes e tokens estimados caracteres/4, não fatura de LLM; tarefa sem dado no projeto volta pulada com o motivo. Inclui `promptToPrototype` e `promptToPrototypeEn`: o roteiro de 17 passos "pedido → protótipo jogável" (C3), em português e inglês (docs/PROMPT-GAME.md) |
| 1 Agent/doctor | estabilizado | navegador sistema/PATH/Playwright, soluções no doctor, sessão morta limpa no status |
| 2 Contexto | feito | índice incremental por hash em `.local/`, sinônimos PT/EN, limite e orçamento de tokens |
| 3 Código cirúrgico | feito | find/read/references/impact/outline com arquivo e linhas; referências sintáticas/textuais |
| 4 Query | feito | coleções principais, filtros, progressão efetiva, origem, sanitize de base64/mapa; projeção `--fields` (campo desconhecido em `unknownFields`), `suggestions` de id próximo e `--limit` honesto até 200 com `_cut {shown,total,truncated}` |
| 5 Edit | feito com limite | dry-run padrão, validação, atômico, hash, undo da última; lote multi-entidade `edit batch --ops` tudo-ou-nada com um undo só (teto em limits.ts); perfil de progressão editável granular (`edit progression <caminho> --set campo=valor`, lote só de progressão tudo-ou-nada, dry-run padrão, hash do perfil, um undo; lote misto base+perfil recusado) |
| 6 Skills/contexto | feito | roteamento curto no AGENTS, `.clineignore`, `.clinerules` apontando à fonte única |
| 7 Testes seletivos | feito | domínio/affected/all; seleção por nome, título e imports |
| 8 Inspeção | feito | seções de estado somente leitura com limite e filtro por entidade (`agent inspect --entity <id>`, casa id/item/name, seção sem a entidade volta vazia com `_entity.found=false`) |
| 9 Diagnóstico | reaproveitado | diagnose/perf/visual/replay existentes; falha aponta log/diagnóstico local |
| 10 Recursos | feito | cache incremental, saídas cortadas, sem servidor permanente novo |
| 11 MCP | não feito, opcional | só depois, reutilizando a CLI; não é requisito |
| 12 Benchmark final | medido abaixo | repetir no PC do criador antes de prometer ganho lá |

## Medição registrada

Ambiente: Linux x64, Node v24.22.1, 01/01/2027. Repositório indexado: 494 arquivos,
3.864.989 bytes, cerca de 966.248 tokens estimados se tudo fosse lido — é o teto que o fluxo evita,
não uma economia medida de fatura. Índice quente: 160 ms, 494 reutilizados, 0 reparseados.
Contexto “notificações”: 110 ms. Validar fixture demo: 50 ms. Query de mapa da fixture: 6 ms,
666 bytes de saída. Dependências: runtime `phaser`, `zod`; dev `@types/node`, `playwright-core`,
`spectorjs`, `typescript`, `vite`. Nenhuma dependência foi acrescentada nesta missão.

Benchmark das tarefas de referência (01/01/2027, mesma máquina Linux, `--repeat 5`, mediana,
projeto demo): contexto 45,3 ms / 12.222 bytes; busca de código 1,7 ms / 236 bytes; leitura
de símbolo 1,8 ms / 1.417 bytes; validação 1,3 ms; consulta de mapa 1,0 ms / 680 bytes.
Consulta de item e edições dry-run voltaram puladas na demo (sem itens nem perfil) e são
medidas de verdade quando o comando roda com `--project` no jogo real, como no teste
automatizado com projeto+perfil temporários. Índice quente: 305 ms, 509 arquivos reusados.

Não medido aqui: tempo/token de uma LLM real nas seis tarefas de referência, GPU do PC do criador,
primeira meia hora jogada e memória do Chromium em partida longa. Meta de reduzir 50% continua meta,
não resultado, até repetir as tarefas com o mesmo modelo antes/depois.

## Próxima ação

Rodar no PC do criador, depois do pull, nesta ordem. `--out medicoes` salva cada medição
na pasta `medicoes/` com data-hora no nome (`doctor-<data-hora>.json`,
`benchmark-<data-hora>.json`), sem sobrescrever medição anterior; a resposta traz `savedTo`.
Com `--out <arquivo.json>` o nome é exato e, se já existir, o comando recusa antes de medir.

1. `node tools/freedom.ts doctor --project Projects/<id>/<jogo>.freedom.json --out medicoes --json`
2. `node tools/freedom.ts benchmark --project Projects/<id>/<jogo>.freedom.json --repeat 5 --out medicoes --json`
   (só leitura e dry-run no projeto/perfil: o único arquivo gravado é a medição do `--out`;
   as tarefas de edição medem no item/perfil reais do jogo e voltam puladas com motivo se
   não houver dado)
3. Uma sessão agent curta (`agent start`, `agent inspect --entity <id real>`, `agent stop`)
   conferindo que fecha sem processo sobrando no Windows.

Comparar os números do PC com a medição registrada acima sem misturar máquinas: ms de
máquina compartilhada não é ms do PC, e token estimado da ferramenta não é fatura. A
subtração é do comando, não à mão: `node tools/freedom.ts benchmark compare
<antes.json> <depois.json> --json` lê duas medições salvas (só leitura, nada grava) e
devolve delta/delta % por tarefa e nos totais em ms, bytes e tokens estimados, com
regressão (piora) destacada; tarefa pulada ou só de um lado volta com o motivo, sem
delta inventado, e plataforma/repeat/projeto diferentes geram aviso.

### Comparação de custo com modelo econômico (DeepSeek/Cline)

Só vale com o mesmo modelo, mesmo projeto e mesmas tarefas, antes e depois do fluxo.
Protocolo repetível, uma tarefa por sessão nova, sem reaproveitar contexto:

| # | Tarefa de referência | Conferência |
|---|---|---|
| 1 | Achar onde um símbolo conhecido é definido e quem o usa | arquivo/linha certos |
| 2 | Dizer o preço efetivo de um item e de onde vem (base ou perfil) | valor e origem certos |
| 3 | Mudar o preço desse item em 1 unidade | dry-run conferido, apply, undo restaura |
| 4 | Mudar preço de 3 itens de uma vez | lote tudo-ou-nada, um undo |
| 5 | Ajustar horas de uma construção que vem do perfil | só o perfil grava |
| 6 | Dizer o estado de um morador numa sessão de jogo | inspeção por entidade, sessão fecha limpa |

Registrar por tarefa e por rodada: modelo e versão, tokens de entrada/saída que o
Cline reportar, custo, tempo de parede, número de chamadas de ferramenta e se a
conferência passou. Rodada "antes" é o modelo sem as instruções do `AGENTS.md`
(ou num commit anterior ao fluxo); rodada "depois" é com o fluxo atual. Sem as duas
rodadas no mesmo modelo, qualquer percentual de economia continua meta, não resultado.

Lote multi-entidade, filtro de inspeção por entidade e edição granular do perfil
entraram em 01/01/2027; MCP continua opcional e posterior, a decidir com número.
