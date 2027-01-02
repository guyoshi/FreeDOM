# FreeDOM no Cline

A fonte de verdade é `AGENTS.md` na raiz. Não duplique regras aqui.
Antes de ler arquivos grandes, use `node tools/freedom.ts context <domínio> --json`,
`code find|read|references|impact`, `query` (`--fields price,category` para lista enxuta) e `edit --dry-run` conforme `docs/AI_WORKFLOW.md`.
Para gastar menos contexto, peça `--compact` (JSON sem recuo, 29% a 60% menor),
`context <domínio> --fields path,responsibility` (só o essencial de cada arquivo),
`code read <símbolo> --lines A-B` (só o pedaço de um símbolo grande) e
`code outline <arquivo> --fields name,line` (mapa do arquivo só com os campos pedidos).
No `query --fields` a origem (`origin`) só volta se for pedida: `--fields origin,price`.
Vários dados de uma vez: `edit batch`/`edit progression batch --ops operacoes.json --dry-run`
(tudo-ou-nada, um undo), não um por um. Estado de uma entidade: `agent inspect --entity <id>`.
Medir o fluxo: `benchmark --project <arquivo> --repeat 5 --out medicoes --json` (só leitura/dry-run no projeto; `--out <pasta>` salva arquivo datado sem sobrescrever medição anterior). Comparar medições salvas: `benchmark compare <antes.json> <depois.json> --json`.
Carregue só a skill `freedom-*` do domínio. Assine commits do Cline com `[Grok]`.
