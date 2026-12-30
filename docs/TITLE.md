# Tela de título

Ao começar — jogo novo, reiniciar ou abrir no player — depois da tela de
loading aparece o título: **Continuar**, **Novo jogo** e **Opções** sobre uma
ilhazinha viva. Atrás, o jogo espera pausado: relógio, abertura do barco,
tempestade e ordens só começam depois da escolha.

## A ilhazinha

É um clone pequeno da cena inicial, não uma arte separada: um recorte do mapa
real ao redor do acampamento de chegada (ou de `settings.title.at`), desenhado
pelo mesmo `drawScene` do jogo, de dia, com o barco na margem quando ele cabe
no recorte. Um punhado do elenco (quem tem sprite, sorteado a cada abertura)
passeia pelo recorte, para, encontra um vizinho e conversa de frente, com
balão. São agentes próprios do diorama (`packages/core/title-screen.ts`):
nunca salvam, envelhecem, recebem ordem nem mexem no jogo atrás. Com
"Tremor e flashes" desligado nas opções, a cena fica parada.

## Os botões

- **Continuar**: só aceso com save guardado; carrega a partida (com a tela de
  loading de novo) sem mostrar o título outra vez.
- **Novo jogo**: transição de fade para a abertura. Com save existente, pede
  confirmação; o save continua guardado até salvar por cima.
- **Opções**: a mesma janela de Configurações da pausa (som, tela, jogo,
  controles), sobre o título.

Setas sobem e descem no menu; o botão principal já vem focado. A música do
título (`settings.title.music`) toca em loop atrás da ilhazinha e entrega
para a abertura na transição; sem faixa própria, toca a música do mapa
inicial.

## Configuração (`settings.title`, opcional)

Sem nada no projeto, o título aparece com o nome do projeto. Para ajustar:

```json
"settings": { "title": { "name": "Tidepaws", "residents": 5, "at": {"x": 96, "y": 150} } }
```

- `enabled: false` — entra direto no jogo, sem título.
- `name` — texto do logo (padrão: título do projeto).
- `residents` — quantos do elenco passeiam (0–12, padrão 5).
- `at` — centro do recorte em células (padrão: acampamento de chegada).
- `music` — faixa do título, no mesmo formato de `settings.music`
  (`src` em `media/audio/…`, `volume`, `crossfadeMs` do loop; `0` repete
  direto). O volume segue Configurações → Música, e o arquivo entra no
  carregamento da tela de loading como qualquer outro som do projeto.

## Onde vive

- Lógica pura do diorama: `packages/core/title-screen.ts`
- Tela e transição: `packages/studio/title-screen.ts` + `title.css`
- Ligação (pausa, Continuar/Novo/Opções): `packages/studio/sim-view.ts`
- Testes: `tests/title-screen.test.ts`

Ao clicar em Continuar ou Novo jogo, toca um sonzinho curto de início (duas notas quentes sobre uma onda suave, sintetizado em `packages/studio/sfx.ts`, sem arquivo de áudio).
