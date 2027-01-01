# Eventos pela linha de comando (D1 — lógica visual)

O editor de eventos do Studio já trabalha em cima de funções puras
(`packages/core/event-editor.ts`) e do catálogo de comandos (`packages/core/events.ts`). Esta CLI
expõe **as mesmas operações** em comando, com o **mesmo validador** do workspace — o que se faz
clicando no editor se faz aqui, e o que sai daqui o jogo aceita.

```bash
npm run events -- actions [filtro] [--json]          # catálogo dos comandos de evento (77)
npm run events -- action dialogue.show [--json]      # o comando: descrição e campos (* obrigatório)
npm run events -- list <jogo.freedom.json>           # eventos: passos, ligações e quem chama
npm run events -- show <jogo.freedom.json> <id>      # os passos de um evento, um por linha
npm run events -- check <jogo.freedom.json>          # valida todos os eventos (sai 1 se algum falha)
```

Alterar (nada grava sem `--apply`; com `--apply` o workspace passa pelo validador antes de ir ao
disco, e a gravação é atômica):

```bash
npm run events -- add    <ws> <id> [--apply]
npm run events -- rename <ws> <de> <para> [--apply]
npm run events -- remove <ws> <id> [--apply]
npm run events -- link   <ws> <alvo> <id> [--apply]        # pessoa, objeto, região ou mapa:<id>
npm run events -- step add    <ws> <id> <comando> [--apply]
npm run events -- step move   <ws> <id> <de> <para> [--apply]
npm run events -- step remove <ws> <id> <posição> [--apply]
```

Códigos de saída: `0` feito, `1` o `check` achou problema, `2` uso errado, `3` arquivo/workspace
inválido (ou id repetido, comando fora do catálogo, posição fora do evento).

## Igual ao editor

| No Studio (editor de eventos) | Na CLI |
|---|---|
| lista de comandos por categoria | `actions [filtro]` (filtro sem acento, acha "Diálogo") |
| formulário do comando (campos e obrigatórios) | `action <id>` |
| lista de eventos, ligações e chamadas | `list` / `show <id>` |
| novo evento (vazio) | `add` |
| acrescentar comando (com valor inicial válido do schema) | `step add` |
| subir/descer comando | `step move` |
| apagar comando | `step remove` |
| renomear evento (levando as referências) | `rename` — leva também as ligações do projeto |
| apagar evento (recusa se outro evento usa) | `remove` — desfaz as ligações do projeto |
| ligar evento a pessoa, objeto, região ou início do mapa | `link` |
| conferência da biblioteca | `check` (e a validação do workspace no `--apply`) |

## O que ele faz sozinho

- **Ligação acompanha o nome:** `rename` troca o id no evento, nas referências de outros eventos
  (`recipeId`, `then`, `else`, `effectId`, `recipes`) **e** nas ligações do projeto (pessoa, objeto,
  região, efeito inicial do mapa).
- **Apagar não deixa ponta solta:** `remove` recusa se outro evento chama o apagado e desfaz as
  ligações do projeto com ele.
- **Passo novo já nasce válido:** usa `newStep` do editor — o valor inicial vem do schema do
  comando (os mesmos do Studio); `event.call` e companhia ganham um evento de apoio quando faltam.
- **Leitura não julga:** `list`, `show` e `check` leem o workspace como está, mesmo torto (o `check`
  é que aponta o problema); só `--apply` valida antes de gravar.

## Exemplo curto

```bash
npm run events -- add  jogo.freedom.json cena --apply
npm run events -- step add jogo.freedom.json cena dialogue.show --apply
npm run events -- step add jogo.freedom.json cena toast.show --apply
npm run events -- link jogo.freedom.json vizinho cena --apply
npm run events -- check jogo.freedom.json
```

## Limites (declarados)

- Os **valores** dos campos de um passo ainda se editam pelo JSON ou por `freedom edit` (o mesmo
  caminho de edição da base); a CLI cobre a lógica (que passos existem, em que ordem, quem chama e
  quem está ligado).
- O `--apply` grava no arquivo do workspace; **não** cria arquivo novo (para isso use `freedom
  edit undo` ou uma cópia antes).
- Não há tela nova no Studio nesta entrega: o editor existente continua sendo a tela.

Provas: `tests/events-cli.test.ts` — 5 testes (catálogo e detalhe; evento novo com ensaio e
`--apply`; passos acrescentar/mover/remover e `check`; ligar/renomear/apagar levando e desfazendo
ligação; `check` acusando evento quebrado).
