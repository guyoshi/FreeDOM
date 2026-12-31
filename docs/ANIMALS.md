# Animais de fazenda

Status: motor implementado em 31/12/2026 (`packages/core/farm-animals.ts`,
ligado em `Game` e no desenho Phaser). Arte das seis espécies existe no
`ilha-jogo` (`assets/animais/fazenda/`, manifesto versão 1); ligar as
referências no pacote do jogo e as regras de obtenção continuam pendentes,
por isso nenhum animal aparece sozinho na ilha ainda.

## Moradores x animais de fazenda

| | Moradores | Animais de fazenda |
|---|---|---|
| Postura | em pé | quatro patas ou aves |
| Roupa | sim | não |
| Comunicação | falam | só sons |
| Papel | trabalham | dão recursos |

Uma espécie nunca aparece nos dois grupos. Animal doméstico não é morador:
não recebe ordem, não conversa, não tem rotina nem inventário próprio.
Não há abate e não haverá porcos. A colmeia é objeto, sem abelha-animal.

## Espécies e comportamento

| Espécie | Postura | Comportamento | Água |
|---|---|---|---|
| Galinha | ave | ciscar (`peck`) | não entra |
| Pato | ave | nadar/passear (`swim`) | entra |
| Ovelha | quadrúpede | pastar (`graze`) | não entra |
| Cabra | quadrúpede | ramonear (`browse`) | não entra |
| Vaca | quadrúpede | pastar (`graze`) | não entra |
| Cavalo | quadrúpede | trotar (`trot`) | não entra |

O animal vagueia em volta do ponto-casa (`home`), alternando parado,
caminhar, agir (comer/ciscar/pastar) e descansar (à noite, 22h–5h, dorme
na pose de sono), no relógio normal do
jogo (`Game.tick`). Reutiliza o mundo: colisão do mapa, células bloqueadas,
moradores e outros animais ocupam espaço; portão colocado conta **fechado**
para animais (moradores continuam passando); corpo grande (vaca/cavalo)
exige as células vizinhas livres também.

## Identidade visual: variantes, padrões e raridade

- Cada espécie tem variantes de cores naturais comuns e incomuns e **no
  máximo duas raras** anormais (o schema rejeita a terceira). Paletas e
  padrões padrão seguem o manifesto de arte do `ilha-jogo`.
- Sorteio ao criar: raridade primeiro — **75% comum, 23% incomum, 2%
  raro** — depois uma variante da categoria. O padrão (nenhum, A ou B, com
  desenho próprio da espécie) vem da variante.
- A identidade (espécie, variante, padrão, raridade, versão da
  configuração, posição e casa) **persiste no save** e nunca é sorteada de
  novo ao carregar nem ao mudar a tabela. Save antigo sem animais carrega
  vazio; variante inexistente no save é erro, não troca silenciosa.
- **Raridade é só visual**: não altera quantidade nem intervalo de produção.

## Recoloração por região

Atlas por espécie: 5 poses (parado, caminhada A, caminhada B, comer,
dormir) × 4 direções (frente, costas, esquerda, direita), índice
`linha*5+coluna`; caminhada alterna A/parado/B/parado. Galinha/pato têm
células 48×48 (âncora 24,42); os demais 96×96 (âncora 48,82).

Duas máscaras independentes do mesmo tamanho do atlas:

- `cores.png` — canais R corpo, G detalhe secundário, B bico/patas.
  Alpha zero mantém o pixel original: contornos e olhos nunca são pintados.
- `padroes.png` — canal R padrão A, G padrão B, aplicado só dentro do corpo.

A cor-alvo é multiplicada pelo sombreamento do pixel original
(luminância), sem tint global. Sem folha ou máscara ligada, o animal
simula e salva normalmente, só não é desenhado: arte faltante nunca bloqueia
o carregamento. Qualidade leve continua desenhando os animais domésticos.

## Configuração

`settings.farmAnimals` no projeto: `species` (substitui o catálogo padrão
quando presente), `chances` (soma 100) e `version`. Cada espécie pode
ligar `art` (`sheet`, `regions`, `patternsMask` como referências
`pacote:prop`, tamanho da célula, âncora, fps) e `product`
(`item`, `count`, `everyDays`). O motor não assume produto nenhum: sem
`product`, nada é produzido nem coletado.

API do `Game`: `addFarmAnimal(espécie, lugar)` cria com identidade
sorteada uma vez; `farmAnimals()` lista cópias com a definição;
`collectFarmAnimal(id)` coleta o produto configurado quando o dia chega,
para inventário e depois armazém, respeitando os slots, e reagenda o
ciclo; `removeFarmAnimal(id)` retira.

## Recursos decididos (ainda sem números)

Só por cuidado com o animal vivo. Galinha: ovo e pena. Vaca: leite.
Ovelha: lã. Colmeia: mel e cera. Cabra e pato: a definir. Cavalo:
transporte. Ícones de ovo, pena, lã e cera já existem no `ilha-jogo`.

## Pendentes — não inventar sem o Gui

- Como se obtém cada animal (compra, presente, visitante, resgate…).
- Alimentação, cuidado, abrigo e o que acontece sem cuidado.
- Reprodução/criação e filhotes.
- Intervalo e quantidade de cada recurso; ferramentas de coleta.
- Ligar as referências de arte no pacote do jogo e conferir visualmente
  cada variante/direção (máscaras iniciais automáticas).
- Sons de cada espécie (gravação real com licença livre, como o resto).
- Cavalo como transporte: montar, atrelar ou só seguir.
