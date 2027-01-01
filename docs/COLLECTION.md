# Coleção (livro de descobertas)

A Coleção é automática: **não existe lista manual para manter**. O catálogo é montado
na hora a partir dos dados do projeto (`Game.collectionBook()` em
`packages/core/game.ts`, classificação em `packages/core/collection.ts`).
Item, receita ou peça de natureza nova entra sozinha, sem tocar em código da engine.

## De onde vem cada guia

- **Itens**: todos os `economy.items` do projeto. Única exceção: item com `piece`
  (cerca, portão e afins, construídos direto de materiais e nunca guardados no
  inventário) fica fora. Filtro sai de `category`; material com nome de mineral
  (pedra, cristal, ferro…) cai em **Minerais** sozinho.
- **Receitas**: receitas da panela (`rules.pot.recipes`) e interações com `recipe`
  nos `objectTypes`. Ingredientes vêm de `needs`/`requires`.
- **Natureza**: peças (`props`) dos pacotes do projeto classificadas como árvore,
  flor, cogumelo ou praia. Jovem, muda e toco da mesma espécie são uma entrada só.

## Regra para conteúdo novo (qualquer IA, sem o criador pedir)

Ao criar ou importar conteúdo novo para um jogo, ele já nasce na Coleção se:

1. **Item novo** em `economy.items`, com `category` certa. Preencher `description`
   com uma linha curta (até 160 letras) quando quiser um texto próprio. É a mesma
   descrição em todo lugar que mostra o item — Inventário, Mochila, Armazém, Loja
   e Coleção leem `itemDescription()` (`packages/core/storage.ts`), nunca uma lista
   paralela. Sem `description`, a engine gera a linha pelo uso do item (semente diz
   o que plantar, ferramenta diz o trabalho dela, comida, material e móvel idem),
   então todo item tem descrição.
2. **Receita nova** na panela ou como interação com `recipe`, com o item de saída
   existindo em `economy.items` (nome, ícone e descrição vêm dele).
3. **Peça de natureza nova** no pacote, com nome ou `category` que a classifique:
   árvore (ou `fruit`, ou cortável), flor, cogumelo, concha/praia. Peça que não
   classifica (cerca, banco, placa…) não é natureza e fica fora, de propósito.
   Preencher `description` com uma linha curta, igual ao item.

Não criar lista paralela de coleção em nenhum jogo. Se algo novo não aparecer,
o erro está no cadastro dele (categoria, nome ou `piece`), não na Coleção.

## Número e ordem

Cada entrada tem número dentro da sua guia (001, 002…), dado pela ordem do
catálogo no projeto e estável ao trocar de filtro. Na tela, cada guia aparece
em ordem alfabética, com o número pequeno no canto do ícone e no detalhe.

## Descoberta

Não descoberto aparece como sombra com `?` e nome `???`. Descobre na primeira
interação concluída (coletar, cortar, colher, pescar, fabricar, pegar na praia),
inclusive feita por morador sozinho na rotina. Ver ou mandar a ordem não descobre.
O estado salvo guarda contagem e dia da primeira vez; save antigo já entra com o
que está no inventário, armazém, mochilas e peixes pegos. Receita só desbloqueia
depois de feita a primeira vez, na Coleção e na panela: receita marcada como
conhecida no projeto, tudo aberto para teste e dica aprendida em carta, presente
ou loja não desbloqueiam. Save antigo mantém só as receitas com prato feito
registrado; as demais voltam a ser sombra com `?`.
