# Vento compartilhado (campo de vento universal)

Um só vento para o mapa inteiro: a mesma direção, a mesma força e as mesmas rajadas alimentam tudo
o que balança ou é levado pelo ar — grama alta, flores, árvores, pétalas, folhas, pólen, esporos,
poeira dos passos, o deslize das nuvens e a inclinação da chuva. Antes cada efeito tinha o seu
próprio rumo (as pétalas sempre para a direita, a chuva sempre torta para o mesmo lado).

Código: `packages/core/wind.ts` (puro, sem Phaser). Schema: `settings.sky.weather.wind` em
`packages/core/model.ts`. Testes: `tests/wind.test.ts`.

## Regra de ouro: opt-in

Projeto sem `settings.sky.weather.wind` (ausente ou `false`) fica **exatamente** como era: as
pétalas continuam derivando para a direita, a chuva mantém a inclinação de sempre. Só quem
configura recebe o campo. A ilha liga o vento em `settings.sky.weather.wind`
(`ferramentas/configure-wind.ts` + `apply-wind.ts` no projeto do jogo).

## De onde vem a força

O céu que já existe (`weatherAt`, docs/WEATHER.md) escolhe o vento; nenhum clima novo foi criado:
céu limpo é calmaria com brisa leve, nublado é brisa firme, chuva sopra e tempestade é vendaval
com rajadas. Como o clima é sorteado em trechos inteiros (meio dia no mínimo), o campo **suaviza
a troca**: nos arredores de cada troca de céu a força entra e sai em rampa (`transitionHours`),
nunca em degrau. Rajadas são passagens suaves de ruído ao longo das horas do jogo, e há manchas
de ar mais calmo e mais forte viajando pelo mapa (`patchCells`).

Tudo é função pura de projeto (semente), regras, hora do jogo e lugar. Não há relógio de parede nem
estado salvo: pausar para o vento, carregar o mesmo save sente a mesma brisa, voltar a uma área dá o
mesmo vento. Nada aqui altera regra, recurso, receita, pesca, dano ou rotina: é só apresentação.

## Configuração

```json
"settings": { "sky": { "weather": {
  "periodHours": 3, "day": { "rain": 20, "storm": 5 }, "night": { "rain": 20, "storm": 5 },
  "wind": {
    "transitionHours": 0.6,
    "patchCells": 20,
    "skies": {
      "clear":  { "strength": 0.08, "gust": 0.1,  "gustRate": 0.6 },
      "cloudy": { "strength": 0.2,  "gust": 0.15, "gustRate": 0.9 },
      "rain":   { "strength": 0.42, "gust": 0.28, "gustRate": 1.2 },
      "storm":  { "strength": 0.85, "gust": 0.35, "gustRate": 1.8 }
    },
    "materials": {
      "grama":  { "strength": 1,   "frequency": 1,   "inertia": 0.4, "gust": 1,   "amplitude": 0.13 },
      "flor":   { "strength": 0.9, "frequency": 1.1, "inertia": 0.3, "gust": 0.9, "amplitude": 0.11 },
      "arvore": { "strength": 1,   "frequency": 0.8, "inertia": 0.7, "gust": 1,   "amplitude": 0.045 }
    }
  }
} } }
```

- `strength` (geral): teto de 0 a 1. `0` é calmaria total.
- `transitionHours`: horas de jogo para entrar/sair de um céu para outro (padrão 0,6).
- `patchCells`: tamanho das manchas de ar mais calmo/mais forte, em células (padrão 20).
- Por céu (`skies`, opcional, os padrões acima valem quando omitido): `strength` 0–1, `gust` quanto
  uma rajada soma por cima, `gustRate` rajadas por hora de jogo.
- Por material (`materials`, opcional): `strength` (quanto do vento ele pega), `frequency` (ritmo do
  balanço), `inertia` (0 responde na hora; 1 é pesado e engole a rajada), `gust` (quanto a rajada
  balança) e `amplitude` (maior inclinação do topo, em radianos, no vento cheio).

## O que já lê o campo

- **Grama alta e flores** (`def.sway`): a inclinação segue o vento na direção em que ele sopra, com o
  perfil `grama`/`flor`; a oscilação antiga continua por baixo. A regra de "quem passa empurra" não
  mudou.
- **Folhas do prado na camada GPU** (`settings.meadow`, Fase G do plano visual; `docs/PHASER.md`):
  as folhas decorativas de capim inclinam para onde o vento sopra com o perfil `grama` e balançam
  em volta desse repouso pelo shader. A camada só é repovoada quando o rumo ou a força mudam de
  degrau (`meadowWindStep`: 8 rumos × 5 forças), não a cada sopro; com movimento reduzido o
  balanço é zero e a folha fica só com o repouso.
- **Árvores**: balançam na direção do vento com o perfil `arvore` quando o vento do céu está ligado
  (`wind` do desenho); em dia limpo continuam paradas como antes, para não obrigar repintura.
- **Pétalas e folhas**: derivam para onde o vento sopra, cada uma com sua turbulência e o balanço de
  antes; sem campo de vento, continuam indo para a direita. As folhas saem em rajadas curtas em
  cerca de 20% do ciclo de cada árvore, com pausa longa entre uma rajada e outra (docs/WEATHER.md).
- **Pólen (desenhado à mão), esporos e poeira dos passos**: deslocados no sentido do vento. O pólen
  da camada GPU continua com a deriva fixa gravada na camada (seria preciso recriá-la a cada
  mudança de vento; fica para a fase de desempenho).
- **Nuvens e névoa de céu nublado** (`SkyScene`): viajam mais rápido no vento forte e viram quando o
  vento vira.
- **Chuva** (`SkyScene`): a inclinação segue o vento; sem campo de vento fica a de sempre. A
  atualização da velocidade horizontal usa a operação nativa do emissor do Phaser 4.3 e, se falhar
  em outra versão, a chuva mantém a inclinação própria sem erro.

## API

- `windAt({seed, rules, weather, season, absHour, x, y, sky?})` → `{x, y, speed, gust}`: direção
  unitária (x leste, y sul), força 0–1 e quanto a rajada está alta (0–1). `sky` força um céu quando o
  chamador já sabe qual é (dia de sino de chuva).
- `windAnswer(rules, material, sample)` → `{x, y, lean, sway}`: resposta de um perfil de material.
- `windRulesOf(project)` → regras ou `undefined` (projeto não optou).
- `Game.windAt(x, y)` (core/game.ts): o vento na hora e no lugar atuais, já com céu e estação.

## Consumidores no jogo

`sim-view.ts` amostra o vento onde a câmera olha e o entrega ao desenho (`windVector`), às partículas
(`AirState.wind`) e à tela do Phaser (`screenStage.wind`). O título usa o mesmo serviço no seu
pequeno dia (`title-screen.ts`). O modal `prefers reduced motion`/movimento reduzido desliga o vento
no desenho, como já desligava o balanço.

## Limites declarados

- Só vento visual: não há dano, queda de árvore, consumo de energia nem física por partícula.
- O vento não sopra dentro de casa nem no interior preto: os consumidores só o aplicam onde já
  aplicavam balanço/partículas.
- Pólen em camada GPU, reflexos de água e o balanço de arbustos (empurrão ao passar) continuam como
  estavam; a fase de vegetação/água do plano visual decide se passam a ler o campo.
- **Laboratório visual (Fase Final):** em **Efeitos → Visual → Avançado → "Setas do vento na
  prévia"** uma grade 9×6 de setas cobre o mapa da prévia com a direção (0° leste, 90° sul), a
  força (tamanho da seta; 200% fica maior) e as manchas de rajada do perfil — `visualWindAt` e
  `visualWindVectors` em `core/visual-lab.ts`, desenhadas por cima da prévia em
  `studio/effects-view.ts`. É só visão do laboratório (não vai para o perfil nem para o save, e o
  "antes" não mostra setas); no jogo continua valendo o campo acima, que lê o céu e a hora.

## Aprimoramento de vegetação e vento — aprovado no planejamento (01/01/2027)
Gui aprovou a evolução inspirada no [post sobre vegetação e vento](https://x.com/lichanglong6/status/2138965050505498746). **Não implementado por esta anotação.** Reusar este campo, perfis, meadow GPU, sway, normal maps/iluminação e personagens; não criar campo paralelo. Começar com sprites existentes, raiz/tronco fixos, deformação crescente em pontas/copa, rajadas coerentes atravessando mapa, tremor sutil e calmaria, recuperação escalonada onde personagem passa, luz/sombra coerentes e distribuição natural junto a caminhos/rochas. Preservar arte, cobertura, colisão, recursos, regras e movimento reduzido. Graduação de detalhe longe (LOD/culling), evitar flicker/popping e processamento por planta/quadro. Máscaras de movimento ou copa separada só se prova visual revelar necessidade; não gerar arte reservada ao Gui.

Gate: cena isolada com vegetação, caminho, rocha e morador, seed/hora/zoom/rota iguais antes/depois, em movimento e parado, luz e sombra, calmaria/rajada/chuva, interação do morador; medir FPS, p50/p95/p99, draws/memória quando disponíveis. Começar pelas duas falhas mais visíveis e validar com Gui antes de expandir. Força, amplitude e luz ajustáveis por perfil; se orçamento apertar, simplificar detalhe distante primeiro. Implementação e metodologia na [missão complementar](PROMPT_AI_FIRST_PRODUCAO.md), fase 6.
