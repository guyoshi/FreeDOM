# Mercado dos moradores

Um prédio que o jogador constrói e abastece, e onde os moradores compram
para si, com o dinheirinho deles. Sistema da engine, reutilizável: o jogo só
configura produtos, preços e arte no prédio (`economy.buildings[].market`).

## Como funciona

- **Abastecer** (clique no prédio pronto): a tela mostra a prateleira, o preço
  de cada produto e quantos cabem. Abastecer tira primeiro do inventário e do
  armazém da comunidade; o que faltar é comprado no atacado com o dinheiro da
  comunidade, pelo `cost` do produto. Produto sem `cost` só entra do estoque.
  Dá para tirar da prateleira de volta para o armazém.
- **Comprar**: em tempo livre, no máximo uma vez por dia, o morador pode
  passear até o mercado (só substitui lazer: nunca trabalho, refeição,
  descanso, soneca ou conversa; ordem, necessidade urgente e noite têm
  prioridade, e ordem no caminho cancela sem cobrar). A compra só acontece na
  chegada, reconferindo prateleira, dinheiro e mochila naquele momento: se
  outro morador levou o último, é só passeio social, sem cobrança.
- **Escolha**: ponderada por gosto (favorito/gostado/nunca o que não gosta),
  fome (comida e bebida sobem), preço e perfil de dinheiro (poupador /
  equilibrado / gastador, de `pockets.ts`: uma compra não passa da fração da
  carteira, salvo favorito). Sem dinheiro, prateleira vazia ou mochila cheia
  só encurtam a lista; ninguém é punido, e pode socializar sem comprar.
- **Uso do produto** (`use`): `hand` usa na mão/mochila, `eat` come na hora,
  `drink` bebe na hora (ambos pelo `eat` do item), `gift` guarda para
  presentear, `keep` é objeto pessoal. Comer/beber não precisa de espaço na
  mochila; o resto precisa.
- **Satisfação**: mercado aberto e abastecido dá +25 de humor para todos;
  quem visitou hoje, +50. Só positivo, nunca falta (causa `market` em
  `mood.ts`).
- **Horário**: `from`/`to` opcionais; fora do horário ninguém passeia até lá
  nem ganha o bônus. Sem caminho ou longe demais da base, a visita não sai.

## Dinheiro: pessoal × comunidade

- A carteira do morador (`purses`, P031) é dele; a compra paga **da carteira
  para o caixa da comunidade** (`store.money`). Abastecer no atacado sai do
  caixa. Os dois nunca se misturam no sentido contrário.
- Hoje a carteira enche pelo presente do jogador (dar moedas). **Decisão em
  aberto do criador**: fonte futura do dinheirinho (salário do bloco
  produtivo, mesada diária ou só presente). Nada no save trava essa troca.
- **Decisão em aberto do criador**: em 29/12 Mercado e Banco foram juntados
  dentro da Loja; este prédio separado, pedido em 30/12, substitui aquela
  decisão para o mercado dos moradores. Confirmar se a Loja continua só para
  o jogador vender/comprar.

## Configuração (exemplo do jogo da ilha)

```json
{"id":"mercado","name":"Mercado","category":"estruturas","w":3,"h":2,
 "market":{"from":7,"to":20,"products":[
   {"item":"pirulito","price":30,"cost":10,"use":"hand","capacity":10},
   {"item":"biscoito","price":20,"cost":8,"use":"eat","capacity":10},
   {"item":"suco","price":25,"cost":9,"use":"drink","capacity":10},
   {"item":"bombom","price":40,"cost":15,"use":"gift","capacity":10},
   {"item":"caderninho","price":80,"cost":35,"use":"keep","capacity":2}]}}
```

## Sortimento rotativo e preço que varia

Nem sempre tem tudo, e o preço não é fixo:

- **Básicos**: produto sem `chance` (ou `chance:100`) está sempre no
  sortimento. É o pirulito, o biscoito, o suco, o bombom e o caderninho.
- **Rotativos**: `chance` é a porcentagem de entrar no sortimento a cada
  rotação (`rotationDays`, padrão 1 dia), no máximo `slots` rotativos de
  cada vez. Itens comuns do dia a dia entram assim: um dia tem milho
  assado e salada, outro dia tem chá e massa da casa.
- **Época**: `seasons` lista as estações em que o produto aparece; fora
  delas não se oferece, e dentro sai cerca de 10% mais barato.
- **Preço do dia**: o preço base passeia até `swing`% para cima ou para
  baixo, sobe com a raridade do item (comum ×1, médio ×1,15, raro ×1,4,
  lendário ×2) e deriva com `inflation`% por ano do jogo. O custo de
  atacado acompanha o mesmo fator. Tudo determinístico pelo dia: a tela,
  a escolha do morador e o recarregar do save veem o mesmo preço.
- Abastecer no atacado só do que está no sortimento de hoje; do estoque
  da comunidade pode entrar qualquer dia. O que já está na prateleira e
  saiu do sortimento espera na prateleira até voltar.

Expansão futura é só dado: pipoca, pão doce, espetinho, sorvete, chá,
flores, revistas e objetos entram como produtos novos, sem código novo.

## Save

Prateleira em `store.market[siteId][item]`; carteira em `purses`. Save antigo
sem os dois carrega normalmente (prateleira vazia, carteira zerada).

## Estado

Implementado e testado (`tests/market.test.ts`): escolha, abastecer/tirar,
compra na chegada, sem dinheiro, prateleira vazia, mochila cheia,
cancelamento por ordem, prioridade de refeição, vários moradores disputando
o último, sem caminho, uma visita por dia, save/load e save antigo, humor só
positivo. Arte do jogo integrada: prédio `mercado` no pack de utilidades e ícones
dos cinco produtos básicos no catálogo de itens (sprites em
`assets/mercado/` do repositório do jogo). Sortimento rotativo e preço
variável testados em `tests/market.test.ts`.
