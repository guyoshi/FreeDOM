# Salvamento: ilhas, slots e autosave

Três ilhas independentes. Cada ilha tem três slots: **Salvamento
automático** (protegido), **Manual 1** e **Manual 2**. O automático nunca é
sobrescrito à mão e os manuais nunca são sobrescritos pelo jogo. Novo jogo
só ocupa uma ilha livre; com as três ocupadas, nenhuma pode ser escolhida
em vez de apagar alguma coisa — apagar um save ou uma ilha inteira é
possível pelo próprio menu inicial (ver "Apagar" abaixo).

- **Título:** Continuar (última partida, com nome da ilha e dia/hora
  embaixo), Carregar jogo, Novo jogo, Opções.
- **Novo jogo:** os três quadrados de save; o livre escolhido fica aceso,
  os ocupados aparecem mas não podem ser escolhidos. Embaixo, o campo
  Nome da ilha (preenchido com Ilha 1/2/3, editável, até 24 caracteres,
  vazio não começa) e o botão Começar. O nome escolhido fica nos cartões,
  no Continuar e em todo save daquela ilha. O "Criar nova ilha" de um
  espaço livre no Carregar passa pela mesma tela.
- **Carregar:** cartões das três ilhas (miniatura, nome, dia/hora,
  moradores, selo "Última partida") e, embaixo, os três slots da ilha
  selecionada com prévia, dia/hora, moradores, data real e botão Carregar.
  Slot vazio fica desabilitado; ilha vazia oferece criar nova ilha.
- **Apagar (só pelo menu inicial):** no Carregar e no Novo jogo abertos
  pelo título, cada ilha ocupada e cada slot ocupado (inclusive o
  automático) tem uma lixeira discreta, só ícone com tooltip. Apagar pede
  confirmação na própria janela, mostrando nome da ilha/slot, dia e
  moradores, com Cancelar e o botão vermelho Apagar bem distintos; nada
  apaga num clique só. Apagar um slot apaga só aquele slot; apagar a
  ilha apaga automático + Manual 1 + Manual 2 dela, com confirmação
  reforçada listando os saves que vão. Miniaturas e as duas cópias
  invisíveis de segurança vão junto, então nada ressuscita. A tela
  atualiza na hora: o quadrado volta a livre no Novo jogo (aceso, com o
  nome padrão editável), o selo "Última partida" e o Continuar do título
  passam para o save mais novo que restou, ou somem se não restou
  nenhum. Ilha que fica vazia perde nome e tempo de jogo, para a próxima
  partida não herdar nada da apagada. Nas telas da partida em andamento
  (Salvar e o Carregar da pausa) não há lixeira: a partida atual é
  intocável. Se o armazenamento falhar, a janela mostra "Não foi
  possível apagar. Tente de novo." e os cartões continuam mostrando o
  save, sem fingir que apagou.
- **Pausa:** Continuar, Salvar, Carregar, Configurações, Sair para o início.
- **Salvar:** cabeçalho da ilha atual (foto, dia/hora, moradores, tempo de
  jogo), automático desabilitado como Automático/Protegido, manuais com
  Salvar ou Sobrescrever (com confirmação de sobrescrever só aquele slot).
- Carregar por cima de mudanças não salvas e sair para o início pedem
  confirmação. Todas as telas usam os menus creme opacos do mockup
  (`gh-window`, ver `docs/UI_KIT.md`).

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
salvando. IndexedDB que não responde também não trava o jogo: a abertura
tem prazo de 5 segundos (e cada transação, 10) e, passado o prazo sem
resposta, cai para o mesmo fallback; respondendo no prazo, que é o caso
normal, os saves existentes são lidos dele como sempre. Abrir qualquer
tela de save responde ao clique na hora com o aviso "Abrindo…" sobre a
tela atual (inclusive o título), tem prazo de 12 segundos e, se falhar,
mostra "Não foi possível abrir. Tente de novo." no mesmo aviso — clique
nenhum morre em silêncio atrás do título, e a tentativa que estourou o
prazo é abandonada sem montar tela atrasada.

A classe `Autosave` de `packages/studio/autosave.ts` é do documento do
Studio, não da partida; o autosave da partida é o `AutosaveScheduler` de
`save-slots.ts`.

Testes: `tests/save-store.test.ts` (rotação de exatamente duas cópias,
migração com conferência, recuperação de corrompido, fallback, remoção
com cópias e bytes corrompidos) e `tests/save-slots.test.ts` (slots,
proteção do automático, gatilhos da tabela, espera de diálogo/cutscene,
coalescência, compra/coleta, apagar slot e ilha pelo menu inicial com
cópias removidas, outra ilha intacta, última partida recalculada, falha
sem fingir que apagou e save migrado apagado sem ressuscitar).

## Proteções da integração

Carregar valida e constrói o estado salvo antes de substituir a partida ou fechar o título. A seleção do personagem e as pausas transitórias do título/menu são reinicializadas antes de remontar a simulação; moradores e abrigos continuam vindo do estado do jogo, sem criar um morador substituto. Caso o slot não possa ser lido, a tela de origem permanece disponível. A gravação manual espera um autosave em curso; o autosave aguarda o fim de diálogos, cenas, salto noturno e telas de pausa/save. Mudanças feitas durante uma gravação permanecem pendentes. Uma falha de autosave volta a tentar após 30 segundos, sem avisos contínuos a cada quadro. A miniatura é opcional e tem limite de espera; quando só há memória volátil disponível, o jogo não anuncia um save persistente bem-sucedido. O IndexedDB só confirma a gravação ao concluir a transação.

Regressão: os testes de slots cobrem mudanças durante a gravação, espera após falha e reinicialização da pausa/seleção no caminho de carregamento (verificação estática do runtime). A entrada em abrigos e a presença dos moradores devem também ser verificadas numa partida real após carregar, inclusive com moradores dormindo no interior.
