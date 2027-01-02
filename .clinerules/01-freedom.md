# FreeDOM no Cline

A fonte de verdade é `AGENTS.md` na raiz. Não duplique regras aqui.
Antes de ler arquivos grandes, use `node tools/freedom.ts context <domínio> --json`,
`code find|read|references|impact`, `query` (`--fields price,category` para lista enxuta) e `edit --dry-run` conforme `docs/AI_WORKFLOW.md`.
Para gastar menos contexto, peça `--compact` (JSON sem recuo, 29% a 60% menor),
`context <domínio> --fields path,responsibility` (só o essencial de cada arquivo),
`code read <símbolo> --lines A-B` (só o pedaço de um símbolo grande),
`code outline <arquivo> --fields name,line --parts symbols` (mapa do arquivo só com os símbolos,
e de cada símbolo só o que foi pedido) e, nas consultas, `--lists summary` é o padrão: lista grande
de objetos vem resumida com o tamanho (`--lists full` traz inteira).
No `query --fields` a origem (`origin`) só volta se for pedida: `--fields origin,price`.
No olhar da partida (`agent inspect`), bloco que já veio igual em outra parte da resposta sai e é
dito em `dedup` (métricas e log).
Resumo do projeto: `project inspect <arquivo> --fields id,title,scene,recipes` (o inteiro é quase
todo a lista de módulos). Consulta e edição de projeto grande usam o projeto já validado em cache
local (`.local/project-cache`, conferido por tamanho, data e hash; `FREEDOM_NO_CACHE=1` desliga);
as referências de uma edição vêm resumidas quando passam de 10 (`--lists full` traz inteiras).
Vários dados de uma vez: `edit batch`/`edit progression batch --ops operacoes.json --dry-run`
(tudo-ou-nada, um undo), não um por um. Estado de uma entidade: `agent inspect --entity <id>`.
Medir o fluxo: `benchmark --project <arquivo> --repeat 5 --out medicoes --json` (só leitura/dry-run no projeto; `--out <pasta>` salva arquivo datado sem sobrescrever medição anterior). Comparar medições salvas: `benchmark compare <antes.json> <depois.json> --json`.
Carregue só a skill `freedom-*` do domínio. Assine commits do Cline com `[Grok]`.
