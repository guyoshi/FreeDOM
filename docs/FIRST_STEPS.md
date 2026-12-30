# Primeiros passos orgânicos

Descobertas N01–N08 ensinadas pela situação, no espírito do Grande Platô: observar, experimentar, ver a consequência. Sem tutorial obrigatório, sem seta permanente, sem bloquear menu, ordem ou exploração. Ação feita fora de ordem conta; descoberta aprendida nunca repete a pista.

- O estado vive no save (`firstSteps.learnt`, dia de cada descoberta) e sobrevive a recarregar; save antigo semeia o que já foi feito (coleção, bancada, plantação, casa).
- A única pista é uma sugestão curta com ícone no topo da tela de Marcos, para quem procura. Nada aparece sozinho na tela de jogo.
- Pedidos de troca dos moradores só entram no meio do caminho, depois de N01–N04: selecionar, ordenar, mochila e madeira/pedra. Antes disso não aparecem nem são criados; save antigo com pedido aberto espera a introdução.
- N01 selecionar morador; N02 primeira ordem de verdade concluída (posse de
  item, passeio e lanche autônomo não contam); N03 abrir mochila/inventário
  ou transferir; N04 madeira e pedra, qualquer ordem e fonte; N05 bancada
  construída **e** fabricação efetiva nela (tábua comprada não conta);
  N06 plantar, regar (à mão ou pela chuva) **e** colher maduro, em qualquer
  ordem; N07 comer ou descansar, por ordem ou por conta própria; N08
  descobrir o crescimento (Marcos) **e** a primeira casa pronta, com a
  celebração existente de quem ganha casa. As partes de N05/N06/N08 vivem
  no save (`firstSteps.parts`) e sobrevivem a recarregar.
- Configuração opcional em `settings.firstSteps`: `enabled:false` desliga; `wood`, `stone`, `bench`, `made`, `house` trocam os ids convencionais (`madeira`, `pedra`, `bancada`, `tabua`).
- Núcleo puro em `packages/core/first-steps.ts`; o jogo alimenta com o que já aconteceu e registra `first-step.N0x` no log da run.
