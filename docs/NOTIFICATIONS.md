# Notificações centrais

Um gerenciador só para todos os avisos do jogo, reutilizável em qualquer
jogo feito com o FreeDOM. Quem produz um acontecimento só enfileira; quem
apresenta é o gerenciador. Nada aparece duplicado, nada se sobrepõe e nada
importante se perde durante cutscene, fade, diálogo, título ou menu: a fila
segura e entrega depois.

## Os dois tipos

1. **Aviso superior** (`kind:'top'`): desce suavemente do topo, fica cerca
   de 3,5 segundos e recolhe. Sempre com ícone ou retrato e mensagem curta.
   Serve para chegada ou partida de visitante, peixe raro ou item especial,
   produto novo na loja, construção concluída, clima especial, aniversário
   (quando o jogo tiver), evolução de relacionamento e desbloqueio menor.
2. **Popup de descoberta** (`kind:'discovery'`): centro da tela, cenário
   escurecido, arte maior com animação, efeito sonoro e simulação pausada
   até o jogador confirmar em Continuar. Reservado para conclusão de marco,
   primeira casa e descobertas excepcionalmente importantes (criação de
   animais, metalurgia, atravessar o rio, navegação — quando esses sistemas
   existirem no jogo, disparam pelo mesmo caminho).

## Regras da fila (`packages/core/notifications.ts`)

- Uma notificação por vez; descoberta passa na frente dos avisos superiores
  que esperam, mas nunca interrompe a que já está na tela.
- Duplicadas pela mesma `key` juntam enquanto esperam ou estão na tela, com
  contador (`×2`). Descoberta mostrada não repete na mesma partida; aviso
  superior pode voltar depois (outro peixe raro).
- Apresentação bloqueada (cutscene, fade, diálogo, título, menu, loading)
  segura a fila inteira; nada é descartado.
- Histórico dos últimos 50 avisos, lido pelo sino na tela de Marcos.
- Partida nova ou carregada limpa fila, histórico e descobertas mostradas.

## Apresentação (`packages/runtime-phaser/notifications.ts`)

`mountNotifications(parent, host)` recebe do jogo: `blocked()` (tela ocupada),
`setPaused()` (pausar a simulação no popup, restaurando a pausa anterior),
`sound()` (cue `top`/`discovery` ou o `sound` da notificação), `confirmed()`
(chamado quando cada aviso termina de ser apresentado: Continuar no popup,
tempo esgotado no aviso superior; ex.: baixar só aquela notícia de
marco/descoberta/conquista, sem apagar as que ainda esperam) e
`reducedMotion()`.

O `toaster` antigo virou adaptador sobre a mesma fila, então `toast.show`
também não duplica nem sobrepõe mais.

Sons (decisão do criador, 01/01/2027), sintetizados em
`packages/studio/sfx.ts` (`NOTICE_SOUNDS`), sem arquivo de áudio e
respeitando a chave de efeitos e os volumes master/efeitos do jogador:
aviso superior toca um toque sutil de colher num copo (clique de contato e
um ping de parciais inarmônicas); popup de descoberta aparece com fade
rápido (0,15 s), pausa a simulação e toca piano sutil de duas notas
(Dó5 e Sol5). Como o som toca só quando o aviso entra na tela, duplicadas
juntadas na fila não repetem o som.

## Como um jogo avisa

- **Por evento**, sem código: ações `notify.top` e `notify.discovery` no
  catálogo (grupo Mensagens), com `key` estável, título, detalhe e ícone.
  `notify.top` pode rodar em página paralela; descoberta não, porque pausa.
- **Por código do jogo**: enfileirar no `NotificationCenter` da partida com
  `key`, `kind`, `title`, `detail`, `icon` (glifo do jogo ou `icon:<nome>`
  do iconset da engine), `image` (retrato ou arte, vence o ícone), `lines`
  (ex.: o que o marco desbloqueou), `durationMs`, `priority` e `sound`.

## Produtores ligados no jogo de simulação

Marco alcançado (descoberta, com os desbloqueios em linhas e confirmação
marcando a notícia como vista), descoberta ganha (popup) e conquista ganha
(aviso superior), enfileiradas em `state.newsQueue` para anunciar em sequência
quando várias caem no mesmo tick, primeira casa (descoberta), construção
concluída, produto novo na Loja, item raro ou lendário coletado, chegada,
fala de partida e partida de visitante, tempestade, onda de calor, chuva de
estrelas e amizade subindo de nível (Colega, Amigo, Melhor amigo). A
primeira leitura só tira a base, então carregar um save não anuncia o passado.

**Desistiu de uma ordem:** a ordem que o jogador deu e que ficou esperando algo
que faltou (ferramenta, ingredientes, mochila cheia, sem caminho ao armazém) sai
da fila depois da espera e sobe um aviso do topo — quem não conseguiu, o que
tentava e a foto do item que faltou ("Lina não conseguiu minerar · porque não tem
picareta"). O passo igual que esperava atrás sai no mesmo instante, e o aviso diz
quantos foram. A regra mora em `core/simulation.ts` (o evento de ordem desistida
leva quem, o que faltou e quantos); a apresentação monta o texto e a arte com os
dados do jogo. Trabalho que o morador escolheu sozinho não avisa.

## Tela de Marcos

Resumo com dia da ilha, barra de progresso e contador de marcos e sino de
histórico de avisos; lista selecionável à esquerda (ícone, nome, estado e
dia); detalhe à direita com hero, seção Obrigatório, seção Escolha N com
progresso das opcionais e Desbloqueia/Liberado em chips e linhas. O ícone do
marco é dado opcional do projeto (`milestones.list[].icon`); sem ele, a tela
usa a bandeira padrão.
