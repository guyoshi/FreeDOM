# Salvamento: ilhas, slots e autosave

Três ilhas independentes. Cada ilha tem três slots: **Salvamento
automático** (protegido), **Manual 1** e **Manual 2**. O automático nunca é
sobrescrito à mão e os manuais nunca são sobrescritos pelo jogo. Novo jogo
só ocupa uma ilha livre; com as três ocupadas, o título avisa em vez de
apagar alguma coisa.

- **Título:** Continuar (última partida, com nome da ilha e dia/hora
  embaixo), Carregar jogo, Novo jogo, Opções.
- **Carregar:** cartões das três ilhas (miniatura, nome, dia/hora,
  moradores, selo "Última partida") e, embaixo, os três slots da ilha
  selecionada com prévia, dia/hora, moradores, data real e botão Carregar.
  Slot vazio fica desabilitado; ilha vazia oferece criar nova ilha.
- **Pausa:** Continuar, Salvar, Carregar, Configurações, Sair para o início.
- **Salvar:** cabeçalho da ilha atual (foto, dia/hora, moradores, tempo de
  jogo), automático desabilitado como Automático/Protegido, manuais com
  Salvar ou Sobrescrever (com confirmação de sobrescrever só aquele slot).
- Carregar por cima de mudanças não salvas e sair para o início pedem
  confirmação. Todas as telas usam os menus de vidro oficiais
  (`gh-window`/`gh-glass-lite`).

## Quando salva sozinho

| Gatilho | Salva |
|---|---|
| A cada 5 minutos reais de jogo ativo | sim |
| Ao iniciar um novo dia | sim |
| Ao pular a noite | sim |
| Após chegada de um novo morador | sim |
| Após desbloquear uma região ou ilha | sim |
| Após viagem entre ilhas | sim |
| Após concluir um marco importante | sim |
| Durante diálogos e cutscenes | espera o término |
| A cada compra ou coleta | não |

Só dispara se houver alterações e o jogo estiver num momento consistente
(sem diálogo, cutscene, visita em cena nem tela de título). Eventos
importantes muito próximos compartilham um único salvamento. O jogador vê
o aviso no canto inferior direito: "Salvando automaticamente…" com ícone
girando, depois "Jogo salvo" ou "Não foi possível salvar", e ele some
sozinho.

## Onde guarda

`packages/studio/save-store.ts` é a camada genérica: chave-valor
assíncrono sobre IndexedDB (banco `freedom-saves`), cada registro com
valor, data e tamanho. `packages/studio/save-slots.ts` monta as ilhas e
slots sobre ela: uma chave por ilha/slot (`<base>:island:<n>:<slot>`),
miniatura ao lado (`:thumb`, foto do CaptureFrame, ver docs/CAPTURE.md) e
metadados da última partida (`<base>:save-meta`). A base continua sendo
`freedom:studio:game:v1` no TESTAR e `freedom:play:<projectId>` no player.
Nenhuma tela conhece IndexedDB; a abertura assíncrona fica atrás da tela de
carregamento existente.

Duas cópias anteriores invisíveis por chave: a cada gravação válida, na
mesma transação, a atual vira backup 1 e a backup 1 vira backup 2; a mais
antiga sai. Nada aparece para o jogador. Se a cópia atual corromper, a
leitura recupera da backup 1, depois da 2, e preserva os bytes quebrados
em `<chave>:corrupt:<data>` para recuperação. Só grava JSON que relê
válido.

Migração: na primeira abertura, as chaves antigas do localStorage (save +
miniatura) são copiadas para o IndexedDB, conferidas relendo, e só então
removidas do localStorage. O save antigo vira Ilha 1 / salvamento
automático sem perder nada, e rodar de novo não duplica nem sobrescreve
partida mais nova já no IndexedDB. Sem IndexedDB (bloqueado ou ausente),
cai para o localStorage com a mesma rotação de cópias, e o jogo continua
salvando.

A classe `Autosave` de `packages/studio/autosave.ts` é do documento do
Studio, não da partida; o autosave da partida é o `AutosaveScheduler` de
`save-slots.ts`.

Testes: `tests/save-store.test.ts` (rotação de exatamente duas cópias,
migração com conferência, recuperação de corrompido, fallback) e
`tests/save-slots.test.ts` (slots, proteção do automático, gatilhos da
tabela, espera de diálogo/cutscene, coalescência, compra/coleta).
