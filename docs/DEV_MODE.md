# Modo DEV e começo 0/0

## Começo 0/0

Jogo novo começa com **0 dinheiro e 0 conchas** (todas as moedas em 0),
ignorando o `initial` das moedas do projeto (`newStore` em
`packages/core/storage.ts`). Save antigo **não zera**: carregar mantém o
saldo que estava salvo. Dinheiro só entra jogando ou pelo Modo DEV.

## Ligar e desligar

Configurações → **Modo DEV: Sim/Não**. Padrão desligado. A chave mora nas
preferências do jogador (`player-prefs.ts`), **fora do save**, e
"Restaurar padrão" desliga junto com o resto.

Ligado, aparece o botão **DEV** abaixo do relógio e da pausa; quando há Marcos, Marcos ocupa esse lugar e o DEV desce para baixo dele. Ele abre um
painel fixo creme opaco à direita (~360px), não-modal: o jogo continua
clicável à esquerda. Abas por ícone com tooltip; Esc ou ✕ fecha.

## Segurança da partida

- **Autosave pausado por padrão no DEV.** A chave "Permitir autosave" no
  rodapé liga de volta. Salvar manual continua possível, com confirmação,
  e grava no slot Manual 1.
- **Restaurar antes do DEV** fica sempre visível no rodapé. A foto é tirada
  na primeira vez que o painel abre na sessão e vive só na sessão: fechar
  ou recarregar perde a foto. Restaurar não apaga saves em disco.
- Toda ação que altera a partida pede confirmação dentro do painel.
- Overrides de clima/evento são de sessão, com **duração única** para
  todos, e nunca entram no save.

## Abas

- **Tempo:** 1 tick, amanhecer/meio-dia/entardecer/pôr do sol/meia-noite,
  avançar simulando +1h/+6h/+1d/+7d (em blocos, sem travar a tela),
  congelar o relógio sem congelar os moradores, 0,25×/normal/rápido/turbo.
- **Clima:** céu, onda de calor, vento, maré, lua cheia e arco-íris por
  override central nos getters do `Game` (`weather`, `cloudy`, `windAt`,
  `heatwave`, `tide`, `fullMoon`, `devRainbow`). Duração única: 1h, 6h,
  1 dia ou até limpar.
- **Eventos:** chuva de estrelas (com a música dela, que já segue o
  getter), visitante escolhendo quem, garrafa na praia (o botão acende
  aguardando a confirmação e depois mostra "Garrafa colocada ✓"),
  encontro com Morador 1 e Morador 2 escolhidos na própria seção (nunca o
  mesmo nos dois; o botão mostra quem vai se encontrar e desabilita com
  menos de 2 moradores), névoa temporária (prévia) e abertura real da
  névoa com confirmação, Primeiros passos, avançar marco e Tudo liberado.
  O painel redesenha a cada atualização preservando a rolagem do corpo e
  das listas internas, por aba.
- **Mundo:** camadas de colisão, caminhos, névoa, regiões e grade;
  inspetor do clicado; foto limpa (PNG sem interface); animal de fazenda;
  renovar natureza; terminar obras; crescer plantações.
- **Moradores:** escolher, câmera, trazer, congelar um, presets
  (descansado/faminto/cansado/feliz/triste/rico), ajustes (energia, comida,
  humor, confiança, bolsa, pontos), conversa/pedido/presente, relação.
  Pontos de habilidade podem crescer; a escolha permanente de habilidade
  **não** é resetada, por desenho.
- **Economia:** dinheiro e conchas (adicionar/definir), item com busca,
  mercado cheio/vazio, consertar/desgastar ferramentas, aprender receitas
  e Coleção, marco.
- **Áudio e diálogos:** prévia das faixas do projeto, solo/mudo dos
  ambientes, parar tudo, prévia de fala por morador e tipo (comum, pedido,
  presente) sem consumir pedido nem presente.
- **Diagnóstico:** FPS/quadro, memória (quando o navegador expõe), LOD
  (zoom, texturas e coisas desenhadas), perf, estado, tamanho do save,
  erros na tela, log, exportar/importar partida em JSON. Importar valida
  o formato antes de tocar a partida.

## Limitações reais

- A prévia sem névoa levanta também a colisão da névoa enquanto ligada,
  porque a névoa fechada alimenta desenho e sólidos pelo mesmo getter; o
  estado real da névoa não muda e volta ao desligar.
- Congelar um morador usa o sistema existente `freeze`, que persiste no
  save (`changes.frozen`); não é só de sessão.
- A foto de antes do DEV é de sessão; recarregar a página a perde.
- Chuva de estrelas forçada só aparece no escuro, como a natural.

## Onde mora

- Regras puras: `packages/core/dev-mode.ts` (overrides, autosave,
  economia, log, importação) e métodos `Game.dev*` em
  `packages/core/game.ts`.
- Painel: `packages/runtime-phaser/dev-panel.ts` (+ CSS), montado pelo HUD
  só com o Modo DEV ligado.
- Host da sessão (snapshot, overlays, inspetor, áudio, diagnóstico):
  `packages/studio/sim-view.ts`.
- Testes: `tests/dev-mode.test.ts`.
