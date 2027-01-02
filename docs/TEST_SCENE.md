# Cena de teste isolada (P140) — montar, simular, fotografar e descartar

Uma **cena de teste** é um pedaço de mundo montado a partir do projeto de um jogo, para a IA
testar luz, caminho, colisão, coleta e rotina **sem tocar no projeto nem no save do jogador**.
Ela não é um jogo novo nem um runtime novo: é um `.freedom.json` feito por recorte, aberto pelo
mesmo `play.html` do Agent (`agent start`), com o mesmo runtime, a mesma validação e os mesmos
comandos de inspeção.

- Descritor (o que montar): `packages/core/test-scene.ts` — schema Zod versionado e portátil.
- Montagem em arquivo: `tools/agent/scene-test.ts` — grava o recorte em `.local/scene-tests/<cena>/`.
- Comandos: `tools/freedom.ts` → `freedom scene plan|build|run|ops|list|discard`.
- Oito cenas prontas do Tidepaws: `Projects/island-demo/tests/scenes/` (no repositório do jogo):
  iluminação da casa, iluminação externa (fogueira, lampião fixo, árvores, pedras e casa),
  morador com lampião, coleta, rotina, casa mobiliada, dois mapas e progressão — a lista com o que
  cada uma prova está em `Projects/island-demo/docs/CENAS_DE_TESTE.md`.
- Fixture genérica do motor: `examples/scenes/demo-peca.scene.json` (um mapa) e
  `examples/scenes/demo-dois-mapas.scene.json` (dois mapas, com a conferência `map-advanced`).

## Como pedir (o fluxo inteiro)

```bash
# 1. O que a cena sabe montar (operação -> pedido em português)
npm run freedom -- scene ops

# 2. Dry-run: o que seria montado, o que fica fora do recorte e o que ainda falta. Nada grava.
npm run freedom -- scene plan --project Projects/island-demo/island-demo.freedom.json \
  --scene Projects/island-demo/tests/scenes/iluminacao-casa.scene.json

# 3. Monta e roda: abre no Agent (Chromium isolado, modo determinístico), dá os turnos,
#    inspeciona, fotografa, fecha e descarta a cena.
npm run freedom -- scene run --project Projects/island-demo/island-demo.freedom.json \
  --scene Projects/island-demo/tests/scenes/iluminacao-casa.scene.json --steps 120

# 4. Outra hora na mesma cena: as paradas do descritor já chegam a horas diferentes na mesma
#    abertura (pelos turnos e, se faltar, pela porta do relógio do painel DEV). Com --hour, a cena
#    abre uma vez por hora pedida, já naquela hora:
npm run freedom -- scene run --project <jogo.freedom.json> --scene <cena.json> --hour 17.5,22

# 4b. Sem tela: a mesma lógica do jogo no núcleo, sem abrir navegador e sem foto — responde as
#     conferências do descritor (`checks`) e não grava nada no disco. Conferência que falha sai
#     com código 16.
npm run freedom -- scene run --project <jogo.freedom.json> --scene <cena.json> --no-render

# 5. Montar sem rodar (para abrir à mão), listar e apagar
npm run freedom -- scene build --project <jogo.freedom.json> --scene <cena.json> [--keep]
npm run freedom -- scene list
npm run freedom -- scene discard <id>
```

Para guardar as fotos fora da pasta da cena: `scene run … --shots saida/cenas`.

Quando o jogo abre na **tela de título**, o `scene run` entra pelo mesmo caminho de um jogador:
clica nos rótulos de novo jogo e começa (`--enter "Novo jogo,Começar"` troca os rótulos). Se um
aviso do kit cobrir a cena (o popup de descoberta, por exemplo), ele é fechado antes da foto — e
as duas coisas saem ditas no relatório (`enteredFromTitle`, `dismissedPopup`).

## O descritor (schemaVersion 1)

```json
{
  "schemaVersion": 1,
  "id": "iluminacao-casa",
  "title": "Iluminação da casa: entardecer e noite",
  "goal": "ver se a luz, o caminho e a colisão funcionam no entardecer e na noite",
  "from": { "project": "Projects/<jogo>/<jogo>.freedom.json" },
  "map": {
    "id": "cena-luz", "width": 16, "height": 12,
    "ground": "ilha:grama", "blockedEdge": true,
    "water": { "x": 0, "y": 11, "w": 16, "h": 3, "material": "ilha:agua" }
  },
  "buildings": [{ "id": "casa-da-mira", "building": "casa", "x": 5, "y": 3 }],
  "props": [{ "id": "pedra-1", "pack": "ilha", "prop": "pedra", "x": 14, "y": 8, "block": true }],
  "objects": [{ "id": "fruta-1", "type": "berry-bush", "x": 5, "y": 7 }],
  "people": [{ "id": "mira", "name": "Mira", "model": "mira", "x": 8, "y": 10 }],
  "blocked": [{ "x": 2, "y": 2 }],
  "light": { "ambient": "#ffffff", "points": [{ "x": 8, "y": 7, "radius": 6, "color": "#ffd27a" }] },
  "occ": [{ "x": 6, "y": 4 }],
  "env": { "hour": 16.5 },
  "sim": { "seed": 7, "steps": 120 },
  "stops": [
    { "name": "entardecer", "hour": 17.5, "shot": true },
    { "name": "noite", "hour": 22, "shot": true }
  ]
}
```

O descritor só fala por **ids do catálogo do projeto de origem**: não copia arte, não copia mapa,
não inventa item. Erro de pedido sai pelo nome do problema, com exemplos do que existe
(`Chão desconhecido: x:y (materiais do projeto: …)`), e a cena inteira é recusada — nada quebrado
é gravado.

### Campos

| Campo | Para que serve |
|---|---|
| `map` | O recorte: tamanho (4 a 64 células), chão (`pacote:material` ou `ts-<tileset>-<índice>`), água opcional e borda bloqueada. |
| `buildings` | Construção do catálogo do jogo (`economy.buildings`). Desenha a arte do pacote e bloqueia o terreno do tamanho dela (`block:false` deixa passar). |
| `props` | Cenário do pacote (`pack:prop`): árvore, pedra, moita. `block:true` fecha as células. |
| `objects` | Objeto com interação, por tipo das regras (`rules.objectTypes`). É o que dá tarefa ao morador. |
| `people` | Personagem (`id`, `name`, `model` do projeto). Com `model`, ele já traz o jeito e a rotina do modelo. |
| `blocked` | Células fechadas à mão. |
| `light` | Luz ambiente e pontos de luz (raio e cor), como o lampião. |
| `occ` | Oclusores de sombra (camada separada de colisão, ver `docs/EFFECTS.md`). |
| `env.hour` | Hora em que a cena começa (`routine.startHour` do recorte). |
| `env.climate` | Clima e estação forçados: `sky` (`clear`/`cloudy`/`rain`/`storm`), `season` (id do calendário do projeto), `heat`, `moon`, `tide`. O jogo aplica pelos mesmos ajustes do painel DEV. |
| `sim` | Semente e quantos turnos dar. |
| `stops` | Onde parar e fotografar, **na mesma abertura** (sem reabrir a cena por hora). A hora de cada parada é alcançada pelos turnos do jogo e, quando os turnos não bastam, pela **porta do relógio**: o painel DEV adianta a hora (`freedom agent dev hour`), com 10 turnos para o mundo reagir e a nota dizendo que o mundo não viveu as horas do meio. `steps` dá turnos só daquela parada antes da foto. `select: "<pessoa>"` põe a câmera e a seleção nela antes da foto (só com tela). `open: "<casa>"` abre aquela casa da cena e fotografa **por dentro** (o cômodo com os móveis), pelo mesmo caminho de clicar na casa e "Entrar"; fecha com "Sair" antes da próxima parada. Casa fora da cena é recusada no plano; sem tela a cena só avisa que abrir a casa pede tela. |
| `checks` | O que a cena precisa provar: passou/falhou depois de rodar (lista fechada abaixo). |
| `save` | A partida de teste: casa mobiliada (obra pronta, dono e móveis dentro) e itens na mochila. Entra nas duas cenas. |
| `second` | Um **segundo mapa** do mesmo recorte (`id` + o mesmo formato do primeiro: `map`, `buildings`, `props`, `objects`, `people`, `blocked`, `light`, `occ`), ligado ao primeiro por uma passagem livre nos dois sentidos. É o mapa que continua andando enquanto o jogador está no primeiro. |

### Partida de teste (`save`) — móveis, dono da casa e mochila

O que vive na partida salva, e não no projeto, entra por aqui. A casa vem como **obra pronta**
(`build` concluído) e cada móvel entra pelas regras do próprio jogo (`actHouse`: cômodo, parede,
passagem livre, limite de móveis) — a cena não inventa regra de decoração.

```json
"save": {
  "house": {
    "id": "casa-da-mira", "building": "casa", "x": 4, "y": 2, "owner": "mira",
    "furniture": [
      { "item": "mesa_jantar", "x": 7, "y": 9 },
      { "item": "lampiao_interno", "x": 8, "y": 7 }
    ]
  },
  "inventory": [{ "item": "machado", "count": 1 }, { "item": "madeira", "count": 6 }]
}
```

- `house.building` precisa ser uma construção **de casa** (`house: true` no catálogo): só casa recebe
  móveis e dono. Para a arte de outra construção, use `buildings`.
- `house.owner` é uma pessoa da própria cena (`people`), e `house.id` é o id da obra.
- Os móveis seguem a grade da casa (os mesmos ids do catálogo de decoração do jogo). Móvel que não
  cabe sai recusado com o motivo do jogo: `Móvel "cadeira" em (0,0) não entrou na casa
  "casa-da-mira": Fora do cômodo`.
- `inventory` aceita só itens do projeto (`economy.items`); item desconhecido é recusado com a
  lista do que existe. Projeto sem economia recusa mochila (não há mochila para encher).
- **Item na mochila de uma pessoa (`"who"`) — 02/01/2027:** `{ "item": "lampeao", "count": 1,
  "who": "mira" }` põe o item na mochila **daquele morador** (a mochila que o jogo mostra em
  `residents[].inventory`), e não na mochila geral. É o que faz um morador acender o lampião que
  leva na mão (`heldLight` no `game.ts` do FreeDOM, lido do item na mochila dele). Sem `who`, o
  item continua indo para a mochila geral, como antes. Pessoa fora da cena é recusada no plano, com
  a lista de quem está nela. A conferência `item-in-bag` aceita o mesmo `who` para ler a mochila
  daquela pessoa (`"a mochila está com o item"` passa a ser `"a mochila de fulano está com o
  item"`); sem `who` ela lê a mochila geral.
- A partida entra nas **duas** cenas. Sem tela (`scene run --no-render`) o jogo já nasce com ela.
  Com tela, o relatório a importa logo depois de entrar no jogo (`agent dev import --file
  partida.json` — o mesmo caminho de "importar partida" do painel DEV), antes de andar, fotografar
  e conferir; o relatório diz `Partida de teste: importada no jogo` e mostra a mochila. O interior
  da casa mobiliada só aparece ao abrir a casa: a cena mostra a casa por fora e a dona no mapa.
- A conferência `item-in-bag` confere a mochila nas duas cenas (ex.: `{"id":"madeira","type":
  "item-in-bag","item":"madeira","min":6}`).

### Clima e estação (`env.climate`) e câmera por parada (`stops[].select`)

O clima que a cena precisa mostrar **não é sorte**: o descritor pede e o jogo aplica pelos mesmos
ajustes do painel DEV (`devSetOverrides`), antes de andar — vale para a cena sem tela e, com tela,
pelo `agent dev overrides`.

```json
"env": { "hour": 19, "climate": { "sky": "rain", "season": "inverno" } },
"stops": [{ "name": "noite-de-chuva", "select": "mira", "shot": true }],
"checks": [
  { "id": "chovendo", "type": "weather", "is": "rain" },
  { "id": "e-inverno", "type": "season", "is": "inverno" },
  { "id": "mira-selecionada", "type": "select", "who": "mira" }
]
```

- `sky`: `clear`, `cloudy`, `rain` ou `storm`. `heat`, `moon` e `tide` (0 a 1) também.
- `season`: id de uma estação do **calendário do projeto** (`settings.calendar.seasons`);
  estação que não existe (ou projeto sem calendário) é recusada no plano, com a lista do que há.
- `stops[].select`: a foto sai com a câmera e a seleção nessa pessoa. Sem tela não há câmera: a
  conferência `select` responde "não deu para medir" (com o motivo), nunca um sim inventado.

### Conferências (`checks`) — passou, falhou ou "não deu para medir"

Cada conferência é uma pergunta de sim ou não, respondida com o que a cena **mostrou** depois de
rodar (posição, tarefa, hora, clima, tela) — tanto com tela (`scene run`) quanto sem tela
(`scene run --no-render`). Quando a cena não mostra o dado, a resposta é `null` com o motivo, em
vez de um sim ou não inventado.

| Tipo | Pergunta |
|---|---|
| `person-moved` | a pessoa `who` saiu do lugar pelo menos `min` células (de onde o descritor a pôs) |
| `person-at` | a pessoa `who` terminou a até `tolerance` (padrão 0,75) do ponto `x,y` |
| `person-doing` | a pessoa `who` está fazendo alguma coisa (tarefa ou atividade) |
| `hour` | a cena chegou à hora `hour` (tolerância 0,05 h) |
| `weather` | o céu do jogo é `clear`, `cloudy`, `rain` ou `storm` |
| `season` | a estação do ano em vigor é `is` (id do calendário do projeto) |
| `select` | o jogo está com a pessoa `who` selecionada (câmera nela) — só com tela |
| `item-in-bag` | a mochila está com pelo menos `min` (padrão 1) do item `item`; com `who`, é a mochila daquela pessoa da cena |
| `in-game` | a cena saiu da tela de título e está no jogo |
| `map-advanced` | o mapa `map` andou pelo menos `min` turnos do simulado dele (é a pergunta do mapa que anda sozinho) |

```json
"checks": [
  { "id": "noah-andou", "type": "person-moved", "who": "noah", "min": 2 },
  { "id": "noah-fazendo", "type": "person-doing", "who": "noah" },
  { "id": "ficou-no-jogo", "type": "in-game" }
]
```

Conferência que cita pessoa fora da cena é recusada já no plano (com a lista de quem está na cena).
`--no-render` roda a classe `Game` do núcleo (`packages/core/scene-headless.ts`) com a semente da
cena: os mesmos turnos, sem Chromium, sem foto e sem gravar nada. Clima e relâmpago ainda sorteiam
fora da semente (`packages/core/rng.ts`), então ali o clima é medido, não garantido.

## Dois mapas (`second`) — provar que o que ninguém olha continua vivo (P138)

O descritor pode pedir um **segundo mapa**, no mesmo formato do primeiro. Ele é montado pela mesma
receita (catalogar, validar, bloquear, pôr gente e luz) e ligado ao primeiro por uma passagem
livre, nas duas direções.

```json
"second": {
  "id": "dois-mapas-horta",
  "map": { "id": "cena-horta", "width": 12, "height": 10, "ground": "ilha:grama" },
  "buildings": [{ "id": "casa-da-horta", "building": "casa", "x": 4, "y": 2 }],
  "people": [{ "id": "dora", "name": "Dora", "model": "dora", "x": 8, "y": 7 }]
},
"checks": [{ "id": "a-horta-andou", "type": "map-advanced", "map": "cena-horta", "min": 40 }]
```

Rodando, a cena **passa pelo segundo mapa e volta** antes de dar os turnos (na cena sem tela é o
`travelTo` do jogo; com tela é o ajuste de teste `agent dev travel`), como um jogador faria — e daí
em diante ele anda sozinho, um turno por turno de jogo. A nota do relatório diz isso, para ninguém
pensar que a cena nasceu com dois simulados por mágica. O relatório traz o **diagnóstico por mapa**
(turno do simulado, se é o mapa na tela, quantas pessoas) e a conferência `map-advanced` responde
pelo turno do mapa pedido — `null` com o motivo quando a cena não mostrou os mapas ou quando o mapa
nem foi visitado. Onde o mapa do segundo recorte morre é no mesmo lugar que o primeiro: os mapas do
projeto de origem ficam fora do recorte (`maps` do relatório diz quais ficaram: `[primeiro, segundo]`).

## O que fica fora do recorte (e é dito no relatório)

O relatório lista tudo o que saiu, com o motivo: névoa, bosques de vaga-lume, cena de abertura,
abrigo inicial, águas nomeadas, a agenda dos moradores globais e os **mapas do projeto de origem**
— todos pertencem ao mapa de origem (para um segundo mapa, peça `second`). A cena é marcada com
`settings.testScene`, e por isso o perfil de progressão do jogo **não** cola nela as peças iniciais
(`starterProps`), que cairiam fora do recorte (`packages/core/progression-profile.ts`).

## Isolamento (o que o comando garante)

- O projeto de origem é só lido: o hash do arquivo é conferido antes e depois e sai no relatório
  (`sourceUntouched`).
- O save do jogador não é tocado: a sessão do Agent é um Chromium com contexto em memória
  (`docs/AGENT.md`), que morre no `agent stop`.
- O recorte mora em `.local/scene-tests/<cena>/` (fora do Git) e é apagado no fim do `scene run`,
  salvo `--keep`. `scene discard` apaga à mão; nada fora dessa pasta é removido.
- Nenhuma escrita vai para `Projects/` nem para `public/`.

## O que ainda falta (declarado, não escondido)

- **A casa mobiliada por dentro, com tela:** a partida entra no jogo (casa, dona e mochila), mas a
  cena ainda não abre a casa; o interior só aparece clicando nela.
- **A cena sem tela (`--no-render`)** não tem foto, não tem tela de título (já começa no jogo) e
  não passa por eventos/áudio do runtime; é a regra e o caminho do núcleo, não o visual. Quando a
  cena não pede `env.climate`, o clima sorteia fora da semente (`packages/core/rng.ts`), então ali
  ele é medido, não garantido; com `env.climate` o céu e a estação são os pedidos.
- **Hora dentro da mesma abertura:** resolvido em 02/01/2027 pela **porta do relógio** — a hora de
  uma parada que os turnos não alcançam é adiantada pelo painel DEV (`agent dev hour`), com 10
  turnos para o mundo reagir, e o relatório diz (`hora adiantada pelo painel DEV`). O mundo **não
  vive** as horas do meio: quem dorme, acorda ou muda de rotina por causa do relógio pode não ter
  mudado. Quando a cena precisa da simulação hora a hora, use `--hour 17.5,22` (uma abertura por
  hora, já naquela hora). Sem tela, a mesma porta (`devSetHour`) vale nas paradas do descritor.
- **Multi-mapa (P138)**: a cena de dois mapas existe (`second`, ver acima) e prova o mapa que anda
  sozinho, turno a turno, com o tempo acertado na volta (ver `docs/MULTIMAP.md`, fases 1 a 5). O que
  ainda não existe no motor, e por isso não tem cena: viagem com **tempo** ("transitando"), veículo
  como abrigo e mapas de instância — e a rotina de morador que muda de mapa (`routines`) só roda no
  mapa olhado.

