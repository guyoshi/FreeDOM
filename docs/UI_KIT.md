# Kit de interface e jogo fora do Studio

## Kit (`packages/runtime-phaser/ui-kit.ts` + `ui-kit.css`)

Peças para qualquer tela de jogo: `windowBox`, `tabs`, `button`, `off`, `bar`, `icon`, `face`, `chip`, `hint`, `fitStage` (desenho em 1280×800 escalado), `applyColors`. Sem regras de jogo. Use as peças antes de criar outras.

- Raiz com a classe `gh`; cores em `--gk-ink`, `--gk-panel`, `--gk-accent`, `--gk-good`, `--gk-track`.
- Dicas de botão (`chip`, `hint`) só aparecem com controle (`body[data-device=pad]`, ver `runtime-phaser/input.ts`). O CSS que as esconde está em `ui-kit.css`.

## Ajustes por projeto (`project.hud`, esquema em `core/hud.ts`)

`colors`, `peopleLabel` e `skills` (até 6). A HUD de gestão aparece quando o projeto tem `economy`.

## Jogo fora do Studio

`npm run dev` e abrir `/play.html?projeto=Projects/<id>/<id>.freedom.json`. Sem parâmetro, procura `jogo.freedom.json` ao lado da página ou pede o arquivo. `npm run build` gera `dist/play.html`; para publicar, coloque o projeto como `dist/jogo.freedom.json`. Usa a mesma tela do TESTAR (`studio/sim-view.ts`) e salva em `localStorage` separado por projeto.

## Pausa e Configurações

Telas fixas da engine (`runtime-phaser/game-menus.ts`), abertas pela HUD com `hud.show('pause')`. Pausa: Continuar, Salvar, Configurações e Sair. Usadas quando o projeto tem HUD e não desenhou um menu de pausa próprio.

Volume fica em `core/audio-prefs.ts`; as demais escolhas em `core/player-prefs.ts`. Velocidade do cursor, vibração e troca de botões aparecem como "Em breve".

Os menus seguem o mockup final aprovado (01/01/2027), compacto: ícone com tooltip e texto só onde o ícone sozinho confundiria. Painel creme **opaco** painel creme **opaco**
(`#f8efd9`), borda tinta `#30264f`, cabeçalho em faixa `#f2e7cb`, blocos
creme claros `#fffaea` com borda `#c9c0a9`, botões e abas retangulares de
canto 12px e a opção escolhida em amarelo sólido `#ffc94f`, visivelmente
acesa. Vale para janelas do HUD, Construir, Salvar/Carregar, painel DEV e
botões do título. Não há vidro, transparência nem embaçado, e não há opção
de estilo nas Configurações. Interior de tenda/casa continua sem painel:
fundo preto e nome com fade.

- **Perfil:** identidade com retrato quadrado, abas retangulares, bloco
  Habilidades em cartões de duas colunas (pontos como ★ N) e, à direita,
  Gostos com Presentear em ícone e Personalidade com Sono; a bio abre em
  "Sobre X".
- **Relacionamentos:** lista de moradores à esquerda (foto, nome, corações)
  e detalhe do escolhido à direita (hero verde-claro, ações em ícone,
  personalidade e bio em "Sobre X").
- **Mapa:** filtros liga/desliga só em ícone com tooltip (Recursos, Casas,
  Fogueiras, Moradores, Visitantes, Armazéns, Animais, Alfinetes),
  marcadores em gota, zoom com % e bússola sobre o quadro, detalhe e
  alfinetes nomeáveis à direita (lista com rolagem própria). **Recursos
  servem para achar o item:** um marcador por material com a foto e o nome
  do item que o objeto rende (árvore rende madeira, pedra rende pedra), no
  ponto mais central de onde ele aparece, com quantos lugares há. Sem
  texto de área não explorada. O nome do alfinete mora no save
  (`marks[].name`, opcional; save antigo sem nome continua válido).
- **Construir:** categorias em ícone (a escolhida mostra o nome), projetos
  em cartões de três colunas com selo de estado no canto e detalhe à
  direita com espaço/tempo/moradores em tooltip, materiais com foto e
  tenho/preciso (nome no tooltip) e descrição em "Sobre o projeto". A
  descrição é autorável por construção (`description` no esquema); sem
  ela, uma linha genérica pelo uso.

Estado: TESTAR (verificado em navegador automatizado; falta jogar com controle real e ouvir o som).

- **HUD inferior:** Moradores mantém o ícone aprovado; Inventário (mochila), Mapa (mapa dobrado com rota e alfinete), Coleção (livro aberto), Construir (casa em obra) e Loja (toldo de banca) usam SVGs próprios de traço, sem cor, no mesmo padrão dos botões. Ao passar o mouse ou focar, o nome aparece legível acima do botão. Marcos fica abaixo do relógio, onde o DEV ficava, e o botão DEV desce para baixo dele. Moeda e conchas são SVGs de traço sem cor, no mesmo padrão, em todas as telas.

## Ícones resolvidos (`runtime-phaser/icon-resolver.ts`)

Toda superfície do jogador desenha ícone pelo resolvedor compartilhado, não
por emoji direto no texto: `iconNode(token, {size, variant, label})` resolve
arte do catálogo do jogo, figura embutida (`daily.emotes`), kit monocromático
e, só sem nenhum deles, o emoji. Controles (abas, botões, cadeados) usam
`variant:'control'` (kit primeiro); contextos coloridos usam o padrão (arte
do jogo primeiro). Imagem real do item continua vencendo sempre. O kit
(`ui-kit.ts`) ganhou os desenhos de céu e de controle que faltavam (nuvem,
lua cheia, arco-íris, vento, névoa, relógio, garrafa, caixa etc.), no mesmo
traço sem cor. Catálogo, prioridade, segurança, cache e clima no relógio:
[ICONSET.md](ICONSET.md).
