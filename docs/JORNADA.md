# Jornada da Ilha

Uma janela só, três abas: **Marcos**, **Descobertas** e **Coleções**.
O botão abaixo do relógio abre em Marcos; o botão inferior e a tecla B abrem
em Coleções. Não há tela separada de Coleção nem de Marcos.

## Marcos

`settings.milestones` (ou o perfil de progressão do jogo) continua sendo a
fonte única: lista com dia mínimo, objetivos obrigatórios, opcionais com
`choose` (bastam k de m, qualquer combinação — especialização sem obrigação
de um caminho só) e desbloqueios de construção, oferta, móvel e natureza.
Obrigatório só quando é fundamental; o resto é alternativa.

**Segredo na fonte:** tudo depois do próximo marco sai do core como `???`,
sem nome, ícone, metas, desbloqueios nem dia (`Game.milestoneView()`).
Tooltip, leitor de tela e inspeção não têm o que vazar. Alcançar um marco
revela exatamente o próximo. Modo DEV/tudo liberado revela, porque é teste.

Marco alcançado vira popup de descoberta do gerenciador central
(`docs/NOTIFICATIONS.md`), com os desbloqueios agrupados numa apresentação
só; descoberta menor vira aviso superior. Nada duplicado, nada durante
cutscene/fade.

## Descobertas

Linha do tempo montada do save (`Game.journeyView()`): primeira vez de item,
receita e natureza (dia guardado na coleção), primeiros passos aprendidos e
marcos alcançados (dia em `milestones.reachedDay`, ausente em save antigo).
Acontecimento importante continua relível aqui mesmo se o jogo fechar.

## Coleções

A coleção automática de sempre (`docs/COLLECTION.md`), agora com dia da
descoberta, fonte de obtenção derivada dos dados reais (oferta da Loja,
marco, estação, horário, chuva, receita, exploração) e ponto de novidade
por aba. Não descoberto: nome e descrição mascarados no core, só pista
genérica. Save antigo nasce tudo visto, sem pontinho retroativo; descoberta
nova acende até abrir a aba. Progresso por guia e grupo sai de
`journeyView().collection.groups`.

Descobertas independentes (peixe raro, flor especial, fenômeno, fruta
dourada, receita experimental, objeto na praia, evento sazonal) não ganham
trava de marco além das condições próprias que já têm.

## Progressões paralelas

As áreas individuais (agricultura, coleta, mineração, pesca, culinária,
fabricação, construção, relacionamentos, decoração, exploração, fauna e
flora) evoluem pelos sistemas que já existem — habilidades e pontos do
morador, coleção, receitas, amizade — sem uma segunda barra de nível da
ilha. Os marcos são a evolução da comunidade, não a única fonte de
progresso, e o jogo continua depois do último marco.

## Origens, conquistas, descobertas e futuro (núcleo genérico)

Base reutilizável em `packages/core/milestones.ts`, sem nenhum dado de jogo:
quem declara conquistas, origens e futuro é o projeto do jogo, no
`settings.milestones` dele (ou no perfil de progressão), nunca o motor.
Tudo é opcional e save antigo continua válido sem os campos novos.

**Origem do desbloqueio (`origins`).** Cada desbloqueio pode declarar de
onde ele realmente vem, numa chave com namespace — `house:<key>`,
`building:<id>`, `offer:<id>` (aceita qualquer string, para tipos
futuros):

```json
"origins": {
  "building:oficina": {"source": "achievement", "ref": "primeira-construcao"},
  "offer:lamparina": {"source": "merchant"},
  "building:praca": {"source": "event", "available": false}
}
```

`unlockAvailable(rules, state, kind, key, fromMilestone)` decide:
tudo-liberado (teste) libera tudo; sem origem, vale a trava de marco de
sempre (`buildings`/`offers`/`house`); `available:false` estaciona o
desbloqueio (preparado nos dados, ainda não obtível, nem com chave
concedida); `source:"milestone"` usa `origin.milestone` (ou a trava
antiga); `achievement`/`discovery` exige a conquista/descoberta do `ref`
ganha ou a chave concedida; as demais fontes (`shop`, `craft`, `event`,
`exploration`, `relationship`, `merchant`) exigem a chave em
`state.unlocks`, concedida por recompensa ou pelo sistema dono (loja,
fabricação, mercador). É assim que um marco 99 deixa de ser a trava real:
a trava passa a ser a origem declarada. Chave já concedida em
`state.unlocks` abre o desbloqueio mesmo sem origem declarada — recompensa
ganha não fica presa atrás de um marco que os dados nunca declararam como
origem dela; só origem estacionada (`available:false`) continua fechada
mesmo com a chave. `label` opcional é o texto de fonte na Coleção; a
apresentação passa por `safeOriginLabel(rules, state, origin)`, que mantém
o texto genérico (`Ainda não descoberto.`) enquanto a conquista/descoberta
da origem for secreta e não ganha, mesmo que o `label` autoral nomeie a
secreta, e mostra o `label` depois de ganha. Sem `label`, o texto genérico
por fonte é `Conquista`, `Mercador`, `Marco 4`… `auditProgression(rules)`
audita os dados autorais e devolve as armadilhas que o schema não pega:
origem apontando para conquista/descoberta inexistente, na lista errada ou
sem `ref` e sem recompensa que conceda a chave; mesma recompensa concedida
por duas entradas; recompensa para origem estacionada; `choose` maior que
a lista `any` da entrada ou que a lista `optional` do marco (que a medida
grampearia em silêncio); portão de construção/oferta/casa além do último
marco sem origem que abra a chave (portão 99 COM origem é o estacionamento
autoral e não é acusado), natureza além do último marco e origem
`source:'milestone'` além da lista sem recompensa que conceda a chave;
objetivo impossível nas entradas e nos marcos (céus/estações distintos
acima de 4, céu que não existe, corações de confiança acima de 5 ou
variante `of` que não existe, contador `tally` que nenhum sistema alimenta,
nível de casa acima de 6 ou de ofício acima de 5); dado morto que a
medida ignora em silêncio (`placed` sem `items`, `items`/`of` em tipo que
não os lê, `stock` com `items` e `of` juntos, janela de venda vazia —
`hours` iguais ou `seasons` vazio fora do atalho da chuva —, chave de
origem ou recompensa sem namespace `tipo:chave`, quantidade 0 em
`grants`/recompensa, `ref` em origem que não é conquista/descoberta,
janela `when` vazia, campo de janela que nunca restringe — `hours`
[0,24], `fromDay` até o dia 1, `rain:false`, `night` ao lado do atalho da
chuva sem estações —, item ou estação repetidos, mesma medida duas vezes
numa lista de escolha `any`/`optional`, onde um feito só contaria duas
vezes para o `choose`); lista de marcos que não se anda como escrita
(`soon` antes do fim bloqueia todos os seguintes, porque `advance` para
em vez de pular; dia mínimo menor que o de um marco anterior nunca
segura nada, porque marcos são alcançados em ordem; `choose:0` mata a
lista `optional` inteira); `future` marcado `available` sem `ref`. Lista vazia
é dado coerente. A auditoria roda na
validação do perfil (`applyProgression`), que também confere as
referências cruzadas com o projeto: portão, origem, recompensa, `grants`
ou objetivo nomeando construção, oferta, peça de casa (item do catálogo ou
`wall:`/`floor:`) ou item que não existe, objetivo `stock` contando
categoria/grupo que nenhum item tem, objetivo `animals` contando espécie
que não existe nas espécies de fazenda do projeto, e janela de venda nomeando
estação que o calendário do projeto não declara (salvo com `rain`, que
vende na chuva pelo atalho), é recusado nomeando a chave, em
vez de nunca abrir/entregar/contar em silêncio; origem estacionada
(`available:false`) pode apontar para alvo ainda inexistente, porque é
conteúdo preparado. Perfil com armadilha ou referência morta é recusado na
carga, na edição (`edit progression`, dry-run inclusive, sem gravar) e ao
jogar, nomeando a chave — dado novo nasce auditado, sem precisar rodar a
auditoria à mão.

**Conquistas e descobertas (`achievements`, `discoveries`).** Listas de
`{id, name, description?, icon?, secret?, milestoneHint?, condition,
rewards?}`. A condição usa os mesmos objetivos dos marcos:
`condition.all` (todos), `condition.any` com `choose` (bastam k de m,
padrão 1); precisa de `all` ou `any`, e os ids são únicos dentro de cada
lista. `milestoneHint` é só pista de apresentação, nunca trava; `secret`
só mascara nome/descrição na apresentação, nunca impede ganhar.
`evaluateProgress(rules, state, measure, day)` ganha tudo que ainda não
foi ganho e cuja condição já vale — retroativo por natureza, porque mede
o estado atual, então save antigo ganha o que já fez. Ele carimba o dia
em `state.achievements`/`state.discoveries`, concede as recompensas
(`rewards.house`/`buildings`/`offers` viram chaves com namespace em
`state.unlocks`, sem duplicar; `rewards.unlocks` entra como está) e
devolve `{achievements, discoveries, items}` com os itens somados, para o
jogo entregar e notificar (gerenciador central, `docs/NOTIFICATIONS.md`).
`state.newsQueue` guarda todas as novidades ainda não mostradas, como chaves
com namespace (`discovery:<id>`, `achievement:<id>`) na ordem em que foram
ganhas, para duas descobertas/conquistas no mesmo tick anunciarem em sequência
pela fila central em vez de a segunda sumir atrás da primeira; a baixa é por
chave, quando cada aviso é apresentado. `newsDiscovery`/`newsAchievement`
seguem como marcadores da cabeça da fila e saves antigos só com eles continuam
anunciando.

**Objetivos mensuráveis (`Goal.kind`).** Além dos clássicos (`built`
total ou de uma construção, `residents`, `stock` por itens, por
categoria/grupo da coleção como `minerals` ou total guardado, `placed`,
`tally`, `houses`, `species`, `dishes`), a condição pode medir:
`collection` (entradas distintas já vistas), `hearts` (total de corações
ganhos — amizade entre moradores mais confiança além do coração inicial —
ou `of:"max"` para o maior coração de confiança com um morador),
`skills` (pares morador×ofício no nível `of` ou acima), `weather`
(céus distintos vividos — limpo, nublado, chuva, tempestade — ou `of`
um céu específico), `seasons` (estações distintas vividas), `decor`
(decoração colocada: quintal e móveis além do kit da casa, peças da aba
decoração e chão pintado decorativo) e `animals` (animais de fazenda).
Céu e estação são função pura do calendário, então save antigo ganha
retroativo sem histórico gravado. Os contadores `tally` alimentados pelo
jogo são `harvest`, `dishes`, `sales` (unidades vendidas), `crafted`
(unidades fabricadas que não são prato), `tools` (ferramentas
fabricadas), `toolUpgrades` (ferramentas de degrau `toolLevels`
fabricadas) e `windowBuys` (compras com a janela da oferta ativa);
contador novo só conta daí em diante, sem inventar passado.

**Futuro (`future`).** Registro preparatório de lugar, ilha ou sistema
que ainda não existe — praça, porto, próxima ilha:
`{id, name, milestone, kind:"place"|"island"|"system",
state:"planned"|"prepared"|"available", ref?, note?}`. Ele **não
desbloqueia nada e nunca aparece para o jogador**; é só o lugar único
onde o plano fica anotado. Quando o sistema existir, edita-se
`state`/`ref` ali, num lugar só, e a trava de verdade entra pelo caminho
normal: uma origem em `origins` (tirando o `available:false`, se estava
estacionado) ou uma recompensa de conquista/descoberta concedendo a
chave. Virar `state:"available"` sozinho não concede nada — quem concede
é sempre a origem/recompensa.

## Instrumentação de ritmo (P127)

O ritmo da Jornada é medido localmente para playtest: tempo ativo até cada
marco, objetivo pronto antes do dia mínimo e espera só do calendário,
intervalos entre conquistas/descobertas/desbloqueios, tempo sem objetivo
novo, chegada de moradores e XP por atividade. Consulta compacta em
`freedomProgressionMetrics()` / seção `progressionMetrics` da inspeção,
que também traz a leitura de balanceamento (`balance`): os pontos que
merecem olhar no ritmo, com os limiares explícitos, sem veredito de uma
sessão só, e o retrato do momento (`snapshot`): alcançado de quantos em
marcos, conquistas e descobertas, o próximo marco objetivo a objetivo e
o que está mais perto de sair, sem nomear secreta nem futuro preparado;
detalhe e limites em `docs/RUN_LOG.md`. Não muda gameplay nem aparece
para o jogador.

## Arte autorada dos marcos

Cada marco aceita `image` opcional (caminho relativo à mídia do projeto, SVG/PNG/WebP; por exemplo `art/marks/start.svg`) além de `icon` (emoji de fallback). A Jornada usa a mesma arte na lista, no detalhe e no histórico de descobertas. Se o arquivo falhar, volta ao emoji ou bandeira. Marco secreto não transmite caminho de imagem no core, não carrega arte e mostra interrogação. Nenhum asset específico de jogo vive no motor.
