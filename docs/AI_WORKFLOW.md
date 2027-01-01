# Fluxo de IA econômico — estado e medições

Objetivo: qualquer IA, inclusive modelo econômico, gastar inteligência no problema, não procurando
arquivos, relendo documentação, repetindo testes ou adivinhando dado que o motor pode fornecer.
Sem API paga para operação determinística, sem dependência nova, sem editor obrigatório.

## Entrada curta

1. Leia `AGENTS.md` (regras) e rode `node tools/freedom.ts context <domínio> --json`.
2. Abra só símbolo/trecho com `code read`, impacto com `code impact`, dado com `query`.
3. Altere dado com `edit --dry-run`, código com edição cirúrgica; valide `test affected`.
4. Para jogar/inspecionar, `doctor`, `agent start`, `agent inspect --section ...`, `agent stop`.
5. Suíte completa + build só em integração/publicação, ou quando o impacto pedir.

## Estado por fase (01/01/2027)

| Fase | Estado | Evidência/limite |
|---|---|---|
| 0 Medição | feita nesta máquina | `benchmark --json`; tokens estimados caracteres/4, não fatura de LLM |
| 1 Agent/doctor | estabilizado | navegador sistema/PATH/Playwright, soluções no doctor, sessão morta limpa no status |
| 2 Contexto | feito | índice incremental por hash em `.local/`, sinônimos PT/EN, limite e orçamento de tokens |
| 3 Código cirúrgico | feito | find/read/references/impact/outline com arquivo e linhas; referências sintáticas/textuais |
| 4 Query | feito | coleções principais, filtros, progressão efetiva, origem, sanitize de base64/mapa |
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

Não medido aqui: tempo/token de uma LLM real nas seis tarefas de referência, GPU do PC do criador,
primeira meia hora jogada e memória do Chromium em partida longa. Meta de reduzir 50% continua meta,
não resultado, até repetir as tarefas com o mesmo modelo antes/depois.

## Próxima ação

Rodar no PC do criador, depois do pull: `doctor --json`, `benchmark --json`, uma query e um edit
dry-run no projeto real, e uma sessão agent curta conferindo que fecha sem processo sobrando.
Lote multi-entidade e filtro de inspeção por entidade entraram em 01/01/2027; MCP continua opcional e posterior, a decidir com número.
