# Cena de teste isolada (P140) — montar, simular, fotografar e descartar

Uma **cena de teste** é um pedaço de mundo montado a partir do projeto de um jogo, para a IA
testar luz, caminho, colisão, coleta e rotina **sem tocar no projeto nem no save do jogador**.
Ela não é um jogo novo nem um runtime novo: é um `.freedom.json` feito por recorte, aberto pelo
mesmo `play.html` do Agent (`agent start`), com o mesmo runtime, a mesma validação e os mesmos
comandos de inspeção.

- Descritor (o que montar): `packages/core/test-scene.ts` — schema Zod versionado e portátil.
- Montagem em arquivo: `tools/agent/scene-test.ts` — grava o recorte em `.local/scene-tests/<cena>/`.
- Comandos: `tools/freedom.ts` → `freedom scene plan|build|run|ops|list|discard`.
- Três cenas prontas do Tidepaws: `Projects/island-demo/tests/scenes/` (no repositório do jogo).
- Fixture genérica do motor: `examples/scenes/demo-peca.scene.json`.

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

# 4. Outra hora na mesma cena (no modo de teste o relógio não anda sozinho):
npm run freedom -- scene run --project <jogo.freedom.json> --scene <cena.json> --hour 17.5,22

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
| `sim` | Semente e quantos turnos dar. |
| `stops` | Onde parar e fotografar. Cada hora pedida abre a cena já naquela hora. |

## O que fica fora do recorte (e é dito no relatório)

O relatório lista tudo o que saiu, com o motivo: névoa, bosques de vaga-lume, cena de abertura,
abrigo inicial, águas nomeadas e a agenda dos moradores globais — todos pertencem ao mapa de
origem. A cena é marcada com `settings.testScene`, e por isso o perfil de progressão do jogo
**não** cola nela as peças iniciais (`starterProps`), que cairiam fora do recorte
(`packages/core/progression-profile.ts`).

## Isolamento (o que o comando garante)

- O projeto de origem é só lido: o hash do arquivo é conferido antes e depois e sai no relatório
  (`sourceUntouched`).
- O save do jogador não é tocado: a sessão do Agent é um Chromium com contexto em memória
  (`docs/AGENT.md`), que morre no `agent stop`.
- O recorte mora em `.local/scene-tests/<cena>/` (fora do Git) e é apagado no fim do `scene run`,
  salvo `--keep`. `scene discard` apaga à mão; nada fora dessa pasta é removido.
- Nenhuma escrita vai para `Projects/` nem para `public/`.

## O que ainda falta (declarado, não escondido)

- **Móveis dentro da casa, itens na mochila e morador dono da casa** vivem na partida (save), não
  no projeto. Montar isso pede uma partida de teste (save descartável) — próxima fatia do P140.
- **Clima e estação** não têm operação no descritor: hoje só a hora e a luz. O jogo tem ajustes de
  clima no painel DEV; falta uma porta de teste para o Agent.
- **Câmera e seleção** (`mover câmera`, `selecionar entidade`) ainda são comandos do Agent
  (`agent wheel`, `agent drag`), não do descritor.
- **Asserções explícitas** (`checks`) ainda não existem: o relatório traz o que foi montado, os
  turnos, a hora de cada parada, as fotos e a inspeção final; a comparação automática de
  "passou/falhou" por regra fica para a próxima rodada.
- **Sem renderização** (teste só lógico, sem tela) ainda é o `tools/simulate.ts` +
  `tools/stress-sim.ts` do núcleo, não a cena: a cena sempre abre o runtime Phaser.
- **Hora dentro da mesma abertura:** no modo de teste o relógio anda muito devagar com `agent
  step` (medido no projeto da ilha: cerca de 0,2 h de jogo em 40 turnos), então o alvo de hora de uma
  parada quase nunca é alcançado no orçamento de turnos — o relatório avisa
  (`a hora não andou ao passo que a cena rodou`) e a hora certa se consegue com `--hour`.
- **Multi-mapa (P138)**: a cena é o lugar natural para evoluir um mapa inativo e voltar, mas a
  simulação de mapas inativos (relógio autoritativo, catch-up, viagem) ainda não existe.

