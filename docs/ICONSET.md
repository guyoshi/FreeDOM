# Ícones compartilhados (iconset)

Um resolvedor só para toda superfície do jogador: HUD, balões, diálogo,
notificações, Jornada/coleção, histórico do sino, mapa, casa, construir e
coleta. A tela de eventos do editor usa o mesmo desenho (resumo do passo,
lista e marcador no mapa); rótulo de opção e placeholder, que não aceitam
nó, mostram só a palavra, com o token interno intacto. A arte colorida é do jogo e fica na mídia do jogo; o motor só valida,
resolve e apresenta. Sem catálogo, o jogo continua exatamente como antes:
figuras embutidas (`daily.emotes`) e o kit monocromático da engine respondem.

- Núcleo puro (sem DOM, sem rede): `packages/core/iconset.ts` — schema do
  catálogo, segurança de caminho/imagem, `IconResolver`, estados do céu.
- Apresentação: `packages/runtime-phaser/icon-resolver.ts` — `iconNode`,
  `weatherNode`, `iconImage` (canvas/Phaser), `loadProjectIcons`, `knowsIcon`.
- Testes: `tests/iconset.test.ts`.

## Como um jogo liga o catálogo

No projeto, `settings.icons.catalog` aponta para um JSON **relativo à mídia
do projeto** (ex.: `art/icones/catalogo.json`). Caminho absoluto, esquema
(`https:`), `..`, barra invertida, query ou pasta oculta são recusados pelo
schema do projeto. O arquivo é buscado uma vez por projeto; catálogo ausente
ou inválido não é erro na tela — embutidas e kit seguem respondendo.

```json
{
  "version": 1,
  "weather": { "clearDay": "sol", "rain": "chuva" },
  "entries": {
    "sol":   { "label": "Sol",   "path": "art/icones/sol.svg",   "aliases": ["☀️"] },
    "chuva": { "label": "Chuva", "path": "art/icones/chuva.svg", "aliases": ["🌧️"] },
    "emblema-jornada": { "label": "Emblema", "path": "art/icones/emblema.svg" }
  }
}
```

- `entries`: id semântico estável (`^[a-z][a-z0-9_-]*$`, até 512 entradas) →
  `label` (tooltip/leitor de tela), `path` (imagem relativa à mídia:
  svg/png/webp/jpg/gif, sem sair dela) e `aliases` (tokens Unicode de
  migração, até 8). `state` opcional é nota de autoria; a apresentação ignora.
- `weather`: estado do céu → id de entrada existente (ver abaixo). Apontar
  para id que não existe invalida o catálogo inteiro.
- Alias repetido: a primeira entrada vence. Uma fonte de verdade, sem troca
  silenciosa.
- Seletor de apresentação (FE0F emoji / FE0E texto) não muda a figura:
  `❤️` e `❤` resolvem igual. O resto do grafema, sequências ZWJ incluídas,
  é preservado exatamente.

## Prioridade de apresentação

O token lógico (emoji, id semântico, `icon:<kit>`) **nunca é reescrito**;
só a apresentação resolve. Para cada token, do melhor para o último recurso:

1. imagem real que o chamador já conhece (a foto do item) — sempre vence e
   nunca é substituída por arte do catálogo;
2. variante `art` (padrão, contextos coloridos): arte do catálogo → figura
   embutida (`daily.emotes`, pelo token ou por alias da entrada) → kit → emoji;
3. variante `control` (botões, abas, cadeados): kit → arte do catálogo →
   figura embutida → emoji;
4. o emoji em si só aparece quando não há arte nem kit. Id semântico cai no
   primeiro alias, nunca no id escrito na tela; id sem alias e token interno
   (`weather:rain`, `need:bag`) caem em `❓`.

`icon:<nome-do-kit>` é controle por construção. Se a figura escolhida falhar
ao carregar, o nó troca sozinho para a próxima escolha e o arquivo que falhou
é lembrado pelo resto do projeto (não pede de novo a cada redesenho).

## Segurança

- Caminho de arte/catálogo: só relativo à mídia, sem `..`, absoluto, esquema,
  query, `//` nem segmento oculto, e só extensão de imagem (catálogo: `.json`).
- Figura embutida: só `data:image/...`. SVG embutido com `<script>`,
  `<foreignObject>`, `<style>`, handler `on*=`, `javascript:`, `@import`,
  `url(...)` não-fragmento ou qualquer `href` que não seja fragmento do
  próprio documento (`#id`, entre aspas) é recusado. Apresentação nunca vira
  código nem busca recurso externo.
- Defesa em profundidade: mesmo fora do schema, o resolvedor descarta entrada
  com caminho inseguro e embutida insegura ao registrar.

## Cache e troca de projeto

Resolução é cacheada por token + variante: tela redesenhada por quadro
resolve cada ícone uma vez e não carrega arte que não mostra. Nada é
pré-carregado; arte carrega no primeiro uso, um arquivo por ícone mostrado, e
`iconImage` compartilha um elemento por figura. `label` do chamador é por
chamada, nunca cacheado contra o token. Abrir outro jogo derruba catálogo,
aliases, cache, figuras e memória de falhas inteiros — arte não vaza entre
projetos. `iconVersion()` sobe quando os ícones do projeto mudam, para a tela
repintar uma vez quando o catálogo chega tarde, não por quadro.

Medição local (01/01/2027, catálogo sintético de 71 entradas, Node 24):
resolução cacheada ≈ 0,12–0,14 µs/op (7,0–8,5 milhões/s); resolvedor novo +
81 resoluções ≈ 142–197 µs no total; parse do catálogo de 71 entradas
(4.892 bytes de JSON) ≈ 211–226 µs, uma vez por projeto.

## Clima no relógio

O host devolve estado, não emoji: `clock().sky` é um `SkyStateInput`
(`weather: clear|rain|storm`, `cloudy`, `night`, `fullMoon`, e extras
`heat`, `meteors`, `rainbow`, `windStrong`, `mist`, `partlyCloudy` só quando
realmente acontecendo). `skyIconState` deriva a figura principal — tempestade
e chuva acima de tudo, noite nublada tem figura própria, lua cheia só em
noite limpa — e até dois indicadores extras ao lado (calor, chuva de
estrelas, arco-íris, vento forte), nunca no lugar da chuva e nunca inventando
estado que o jogo não tem. O relógio desenha 20 px (extras 16 px), com a
condição em tooltip e nome acessível. Arte vem do mapa `weather` do catálogo;
sem ela, o kit responde por estado. Os 13 estados nomeáveis são `clearDay`,
`clearNight`, `fullMoon`, `cloudy`, `cloudyNight`, `rain`, `storm`, `heat`,
`meteors`, `rainbow`, `mist`, `wind`, `partlyCloudy` — estado sem regra real
no jogo espera no catálogo, não é inventado para enfeitar. Ver
[WEATHER.md](WEATHER.md).

## O que continua Unicode de propósito

Token de lógica e conteúdo no núcleo (`core/game.ts`, `daily.ts`,
`event-world.ts` etc.), fala livre, símbolos tipográficos (✓ ★ ♥ ✕ →) e o
emoji como último recurso quando não há arte nem kit. A meta não é zero
Unicode no repositório: é zero emoji genérico na superfície do jogador onde
existe ícone equivalente.

Auditoria de resíduo (01/01/2027, sobre `7e59f8b`): toda superfície do
jogador desenha pelo resolvedor/kit — HUD, clima, balões, diálogos,
notificações, Jornada, prateleira (marca `mark` como token), dica do cursor
(`leadingIcon`) e editor de eventos. O resíduo real achado foi a marca de
momento da loja (noite/chuva) colada no nome da oferta como texto; agora
viaja como `mark` (token) + `markText` (palavra) em `ShopOffer`, desenhada
por `iconNode` na célula e no detalhe, com a palavra no rótulo acessível.
Segue Unicode de propósito: fala dos moradores (texto livre, ex. presente
anunciado), símbolos tipográficos no núcleo/editor, `fillText` de emergência
no canvas do editor quando a figura não carrega, e o ✓ tipográfico do Studio. Terceira
varredura (01/01/2027, sobre `184714d`): o sinal de aviso do Studio ainda
ia cru no texto (estado de salvamento, avisos de efeitos, avisos de sprite)
embora o kit já o desenhasse como `alert` e a tela de eventos já o usasse
pelo resolvedor — ter desenho no kit não basta, tem de ser desenhado por
ele. Agora os três lugares usam `iconNode` com a palavra ao lado e rótulo
acessível "Aviso", o backup recuperado usa o ícone de reiniciar do Studio,
e o teste de varredura também reprova aviso cru fora de uma chamada
`iconNode`.
O teste de varredura em `tests/iconset.test.ts` continua cobrando kit ou
classificação explícita para todo pictograma novo do código, agora recursivo
em `packages/` e incluindo CSS e `play.html` (a marca da loja escapou de uma
varredura mais estreita). A prateleira de moeda rara segue o mesmo contrato
da loja: `ShelfOffer.mark` (token) + `markText` (palavra) para tempestade,
lua cheia e móvel raro, desenhada por `iconNode` na célula e no detalhe, com
a palavra no rótulo acessível — nenhuma marca é só desenho silencioso.
Segunda varredura (01/01/2027, sobre `8be9275`, incluindo símbolos de
controle fora da faixa de pictogramas): `⏸`/`↻` crus nos selos de tarefa e de
ordem da HUD, `⏸` cru no botão de pausa e `▶` cru no chip de faixa do painel
DEV — o kit já desenhava pausa/play/repetir, só faltava o token resolver para
ele. Agora os três tokens resolvem para o kit e cada selo leva a palavra
("Em pausa"/"Repete") no rótulo acessível, igual à loja e à prateleira; o
teste de varredura cobre também `⏸ ▶ ↻`. Seguem tipográficos de propósito:
setas de controle de teclado/controle e o sinal do número de moedas que sobe/desce.

Quarta varredura (01/01/2027, sobre `6fb8500`): marcas que o kit já desenhava
ainda iam cruas na superfície do jogador — estrela de pontos/talento no
treinamento e na ficha, salvar/ir do mapa, estado e seleção de construir,
sim/não do evento, marca de item marcado na mochila/armazém, gostos
(favorito/gosta/não gosta), selo de pontos no botão de moradores (antes
`content` de CSS) e cancelar de construir. Agora `✓`/`➜`/`✕` também resolvem
para o kit (`check`/`right`/`close`, como `★`/`♥` já resolviam) e cada lugar
desenha por `iconNode`/`icon` com a palavra ou o rótulo acessível ao lado
("Pontos: N", "Talento", "Salvar", "Ir até lá"); o significado dos símbolos
não muda, só o desenho. O teste de varredura reprova `★ ✓ ➜ ♥ ✕` crus em
`packages/runtime-phaser` fora de `iconNode`, preservando token interno do
núcleo, fala livre, tipográfico do Studio e o selo de balão da cabeça.

Quinta varredura (01/01/2027, sobre `3e02315`): os controles geométricos do
jogador ainda iam crus — marca de continuar do diálogo (o visual do projeto
escolhe entre descer/direita/ponto/estrela/coração, e só três resolviam para
o kit), triângulo de "tem mais texto" no CSS, bússola e zoom do mapa e todos
os botões de mais/menos do jogador (quantidade, mochila, volume nas
configurações, hora do evento, chamar construtores, espaço vazio da panela).
O kit ganhou os desenhos monocromáticos que faltavam (`minus`, `down`, `up`,
`dot`, no mesmo traço) e os tokens `▼`/`▲`/`●`/`−` resolvem para eles; cada
lugar desenha por `iconNode`/`icon` com o nome acessível que já tinha
("Continuar", "Ampliar mapa", "Menos um"...) e o triângulo do CSS virou forma
CSS, sem glifo. Token interno do visual (`confirm: down|right|dot|star|heart`),
fala livre, imagem real de item, selo de balão da cabeça, chips do painel DEV
e o sinal do delta de moedas intocados. A varredura reprova `▼ ▲ ●` crus no
runtime e `+`/`−` como rótulo inteiro de botão do jogador.
