# Motor de eventos e diálogos — v0.5

A fonte única das 15 ações disponíveis é packages/core/events.ts; npm run catalogue exporta descrição e JSON Schema gerado por Zod. Receitas são JSON, nunca scripts por cena. Consulte primeiro o catálogo.

## Composição

- dialogue.show: mostra fala e aguarda confirmação.
- dialogue.choose: mostra 2–12 opções com IDs estáveis e armazena o ID escolhido em storeAs.
- state.set: variável escalar (boolean/string/number) em chave estável.
- event.if: compara uma chave com equals por igualdade estrita, chama then ou else por ID; chave ausente dá falso.
- event.call: chama receita reutilizável por ID.
- camera/transition/lighting/particles/wait: consultar catálogo.

A biblioteca é uma lista JSON de receitas. O runner recebe raiz e biblioteca. IDs únicos, referências existentes, entidades válidas, nenhuma recursão, máximo 32 níveis e 10.000 passos de expansão conservadora. Pré-valida todos os ramos, mesmo os não escolhidos, e as capacidades de runtime alcançáveis antes de efeitos. Variáveis são compartilhadas por um runner, alterações são confirmadas apenas ao sucesso da sequência. Cancelamento cooperativo: runner.cancel() envia AbortSignal e o lock permanece até o port.finish(). Demo cancela timers/tweens/modal e reseta efeitos transitórios, restaura câmera em falha/cancelamento. Não há rollback universal de efeitos externos ou iluminação. Não salvar durante eventos. Novo save da demo contém world + events + triggers; antigo save de mundo continua legível; reset reinicia os três.

Exemplo funcional: examples/demo/choice-event.json + examples/demo/event-library.json. Use:

```sh
npm run validate-event -- examples/demo/choice-event.json examples/demo/project.json examples/demo/event-library.json
```

O componente reutilizável DialogueView apresenta falas e escolhas para a demo; o runtime não cria HTML por conversa. ESC fecha falas comuns; escolhas exigem seleção. O core não importa DOM/Phaser.

## Próximos incrementos

Integração de sinais com sistemas de regiões, tempo, mudança de estado e simulação; parâmetros de receitas e variáveis com escopos e defaults, operadores lógicos e comparações, condições compostas, limpeza ampliada de efeitos persistentes, concorrência limitada, localização, tipos de apresentação de fala, log e replay, migração de versões, editor e prévia. Cada nova capacidade deve usar o catálogo único. Não criar interpretador de código arbitrário.

## Gatilhos v0.5

TriggerDispatcher (packages/core/triggers.ts) recebe lista de gatilhos e biblioteca de receitas. Tipos interaction(targetId), region.enter(regionId, entityId opcional), signal(name), tick(tick exato). O emissor controla quando o sinal ocorre; não há polling nem scheduler aqui. Prioridade decrescente, desempate por ID, once persistido apenas após sucesso. Busy devolve status explícito (não enfileira); sistema chamador decide reenvio. Exemplo examples/demo/triggers.json usa o botão Interagir. A integração completa de regiões/tempo será feita pelos módulos apropriados. npm run catalogue exporta também triggerSchema.

## Câmera v0.5

camera.follow e camera.stop-follow são ações registradas; camera.focus/reset usam CameraController compartilhado. Bounds do mapa, lerp nativo 4.3 independente de fps, zoom, stop follow e restauração de snapshot quando evento falha/cancela. Demo permite seguir Tavares e restaurar câmera. Presets configuráveis, offset/deadzone por receita e troca de cena ainda são futuros.

Ports antigos podem ignorar o argumento AbortSignal, mas nesse caso cancelamento aguarda a operação pendente; para interrupção imediata port deve tratar abort, limpar recurso e rejeitar. Nunca liberar controle enquanto port ainda produz efeitos. Cancelamento não reverte side effects externos já concluídos.

## Regiões do cenário

Uma região com `eventId` vira um gatilho `region.enter` (`regionTriggers`, id `region-<regiao>`) e passa pelo `TriggerDispatcher`, na demo e no Studio. A entrada é definida por `enteredRegions` em model.ts. A receita precisa estar na biblioteca carregada pelo runtime.

## v0.6 — templates, escopos e localização

- event.branch: condição Zod composta (all/any/not/exists/eq/ne/gt/gte/lt/lte). Ausência de chave é false nos comparadores; comparação numérica exige dois números; not inverte subcondição. Limites de 256 nós/16 níveis de entrada; preflight valida ramos e referências. Editor de condições aninhadas integrado ao Studio.
- packages/core/event-templates.ts: pacote JSON schemaVersion 1 com templates, instances, recipes e localization. Um template declara parâmetros tipados string/number/boolean (defaults opcionais), locals (nomes de estado por instância) e steps. {$param:"nome"} substitui argumento, {$local:"chave"} gera chave estável ID-da-instância--chave, {$text:"chave"} resolve locale e fallback. Sem eval/código arbitrário. Escopo é persistente por instância, não local transitório de cada chamada; argumentos são ligados na autoria/compilação e não dinamicamente durante a sequência. Valida tipos e receitas resultantes antes de execução.
- Presets câmera focus/follow em cameraTemplates são templates comuns que chamam ações existentes. Não criar uma classe por preset.
- `npm run compile:events -- examples/demo/event-package.json examples/demo/project.json en-GB` gera biblioteca JSON executável; use locale pt-BR/en-GB. A biblioteca resultante pode ser importada em Studio como lista de receitas. Preservar pacote autoral como fonte de verdade; não editar o resultado para corrigir lógica do template. Troca de idioma requer recompilar/recarregar receitas; não há runtime de tradução de UI inteira nem seletor visual de templates/localização nesta edição.
- A outra IA integrou region.enter através do TriggerDispatcher. Para sinais de simulação, usar contratos existentes e não duplicar motor. Testes cobrem escopos, fallback, condições e validação.

## Efeitos v0.7
O catálogo inclui audio.play/stop/mix, lighting.point/remove, weather.set, filter.set e fx.clear. Todos delegam a EventPort.applyEffect. Presets e schema de assets em core/effects.ts, ver EFFECTS.md. Ações persistentes não são revertidas automaticamente no cancelamento.

## v0.8: efeitos avançados
Novas ações daynight.set, lighting.follow, lighting.shadows, scene.transition e audio.crossfade. filter.set aceita shaders nativos e GLSL originais por ID. Transição deve ser o último passo direto (não subevento) de uma receita e o destino precisa estar registrado. Após o commit nativo, cancelamento aguarda a conclusão da transição. Mixer/ciclo são compartilhados por Game. Ver EFFECTS.md.

## Padrões para quem cria eventos (pessoa ou IA)
Referência: editor de eventos (Game Event) do projeto Animals.

**Grupos de ações** (campo `category` do catálogo, mesma ordem em todo editor): Diálogo, Mensagens, Fluxo do evento, Variáveis, Movimento, Câmera e cutscene, Luz e ambiente, Áudio, Sob medida. Toda ação nova entra num grupo.

**Qual mensagem usar**
| Situação | Ação | Bloqueia |
|---|---|---|
| Aviso passageiro (item, missão, save) | `toast.show` | não |
| Informação que o jogador precisa ler | `popup.show` | sim, um botão |
| Decisão sim/não | `popup.confirm` + `event.if` | sim |
| Conversa | `dialogue.show` / `dialogue.choose` | sim |

**Fala**
- `entityId` prende o balão ao personagem; sem ele, usa o nome de quem fala.
- Escolhas: de 2 a 5 opções (o formato aceita 12, o editor para em 5).
- Tags: `[page]` nova página, `[wait=0.5]` pausa, `[speed=20]` letras por segundo, `[highlight]…[/highlight]`, `[shake]…[/shake]`, `[icon=id]` mostra a imagem de um item da economia (ou o emoji dele, sem imagem), também no texto das respostas; id que não existe fica escrito, para o erro aparecer. `{variavel}` mostra o valor guardado.
- Nunca usar "NPC" ou texto provisório como nome visível.

**Fluxo**
- IDs de eventos são estáveis; não renomear o que já está em save.
- Trechos repetidos viram um evento próprio, chamado por `event.call`.
- Cutscene: `cutscene.set` ligado → movimento/`camera.focus`/fala → `camera.reset` → `cutscene.set` desligado. Sempre devolver câmera e controle.
- Cutscene que dá para pular: marque a receita com `skippable: true`. Quem roda mostra **Pular** e chama `EventRunner.skip()`; a receita termina como `skipped` (o estado escrito até ali é mantido) e o adaptador limpa a tela (câmera, barras, HUD). `canSkip` diz se dá para pular agora. Não confundir com `cancel()` (ESC), que desfaz o estado. Toda cutscene (abertura inicial, chegada, névoa e `cutscene.set`) mostra barras finas de filme em cima e embaixo, só enquanto a cena segura a tela; ao devolver o controle, as barras somem. Barras finas, sem roubar tela nem cobrir fala ou botão de pular.
- Partir dos modelos do editor: Conversa, Pergunta com escolha, Popup com confirmação, Alerta no topo, Aviso importante, Entregar recompensa, Cena com câmera, Câmera segue, Personagem vem falar, Cutscene curta.


## Gatilhos e páginas (personagens e objetos)
`pages` no personagem/objeto (comando `event.pages`, ou Personagens e objetos no editor). Vale a **última** página cuja condição é verdadeira; sem `pages`, `eventId` é uma página de interação.

| `trigger` | Quando roda |
|---|---|
| `interact` | jogador interage de perto |
| `touch` | jogador chega ao lado |
| `auto` | uma vez quando a página passa a valer |
| `parallel` | repete em segundo plano; não pode falar, travar nem mover o jogador |

Quem quer falar mostra três pontinhos se formando e apagando no balão sobre a cabeça. `important: true` numa página `interact` põe sempre uma bolinha vermelha nesse balão.

**Memória própria:** chaves `self-...` pertencem a quem disparou (`self-veio` em "ana" vira `self-ana--veio`) e vão no save. Para "só na primeira vez": condição `not exists self-visto` e `state.set self-visto`.

## Movimento
`move.to`, `move.route` (`up`, `down`, `left`, `right` e diagonais como `up-left`), `move.face`, `move.jump`, `move.teleport`, `map.transfer` (deve ser a última ação). `x`/`y` são em blocos. `wait: true` espera chegar.

## Efeitos sob medida
Os comandos prontos servem para montar rápido; quando o pedido vai além deles, escrever um arquivo em `packages/extensions/` (contrato em `types.ts`) e chamar com `custom.run`; `custom.clear` remove. O efeito aparece sozinho no editor, com seus ajustes. Antes, combinar as ações existentes; o que for reutilizável e geral deve virar ação do catálogo.


## Cena, itens e lógica extra (27/12/2026)

Cena: `scene.show/create/remove`, `actor.emote`, `actor.animate`, `screen.image/clear`, `hud.set`, `game.save` (grava quando o evento termina), `npc.freeze`.
Itens e progresso: `item.give/take`, `reward.give`, `attribute.change/set`, `quest.start/task/finish`, `unlock.set`, `shop.open`.
Lógica: `flow.repeat/random`, `random.number`, `state.math`, `timer.start/stop`, `input.text/number`, `npc.behavior`, `move.push`.

- `shop.open`: se o projeto tem `economy` e `currency` é uma moeda dela e todos os itens estão no catálogo, abre a tela de loja da HUD (comprar; vender quando a moeda é a primeira), com o Inventário e o Armazém. Senão, menu de diálogo com um item do inventário como dinheiro.
- Condições também leem `item-<id>`, `attr-<id>`, `game-hour`, `game-day`, `quest-<id>` e `unlock-<id>`.
- Mudanças de cena, temporizadores, comportamento e pausa de NPCs são salvos com a partida.
- Limites: itens e vida já alterados não voltam se o evento for cancelado; HUD escondida não é salva; `npc.freeze` para só o movimento autônomo.

## Diálogos: aparência no projeto, estilo na fala (27/12/2026)

- A aparência fica em `ui.messages` (Telas → Diálogos; comando `messages.set`): balão ou caixa, posição, foto, nome, ícone de confirmação, som das letras, velocidade, entrada, fonte, tamanho, cores, itálico e borda tracejada. Padrão: balão sobre quem fala, com espaço para a foto sempre reservado.
- Variações são estilos com nome (`messages.styles`); prontos: `pensamento`, `grito`, `narrador`, `placa`. A fala escolhe com `look`; `expression` troca o rosto. A IA usa um estilo existente; pedido novo vira estilo novo, sem ajuste solto na fala.
- Personagem (modelo): `portrait`, `expressions`, `voice`, `nameColor`. Sem retrato, a foto usa a cabeça do sprite ou a inicial.
- Não há envio de fonte própria.

## Efeitos fixos e "Rodar efeito" (28/12/2026) — TESTAR
- `effect.run` (Rodar efeito): `effectId` é um efeito fixo da engine ou um evento do projeto; `targetId` (opcional) escolhe em quem os efeitos de ação acontecem. Vazio = quem acionou o evento.
- Fixos em `core/builtin-effects.ts`, disponíveis em todo projeto. Tela: fx-clear, fx-night, fx-rain, fx-tempestade, fx-snow, fx-memory, fx-cycle, fx-water, fx-fog. Ação: fx-colheita, fx-impacto, fx-presente.
- `fx-alvo` é o ID reservado que significa "o alvo"; um efeito do projeto pode usá-lo para também servir a qualquer personagem. Partículas exigem um personagem (não um objeto).
- Efeitos novos de um projeto são eventos do próprio projeto (feitos pela IA ou à mão). A tempestade fixa não toca som: a engine ainda não traz áudio próprio.

## Tela "Eventos" do Studio (Estado: TESTAR)

- Substitui a aba História. Mostra os eventos do mapa escolhido, agrupados por quem os dispara (personagens, objetos, áreas, início do mapa, outros eventos, soltos), com busca por nome, fala ou item.
- Cada evento: **Quando acontece** (gatilho e alvo), **Só se** (condição da página) e **O que acontece** (passos em uma linha; clique para editar).
- O mini mapa marca quem tem evento.
- Ligar, desligar e mudar gatilho: `packages/core/event-links.ts`.
