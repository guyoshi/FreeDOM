# Primeiros passos orgânicos

Descobertas N01–N08 ensinadas pela situação, no espírito do Grande Platô: observar, experimentar, ver a consequência. Sem tutorial obrigatório, sem seta permanente, sem bloquear menu, ordem ou exploração. Ação feita fora de ordem conta; descoberta aprendida nunca repete a pista.

- O estado vive no save (`firstSteps.learnt`, dia de cada descoberta) e sobrevive a recarregar; save antigo semeia o que já foi feito (coleção, bancada, plantação, casa).
- A única pista é uma sugestão curta com ícone no topo da tela de Marcos, para quem procura. Nada aparece sozinho na tela de jogo.
- Pedidos de troca dos moradores só entram no meio do caminho, depois de N01–N04: selecionar, ordenar, mochila e madeira/pedra. Antes disso não aparecem nem são criados; save antigo com pedido aberto espera a introdução.
- N01 selecionar morador; N02 primeira ordem concluída ou item recolhido; N03 abrir mochila/inventário ou transferir; N04 madeira e pedra na coleção; N05 bancada pronta e algo fabricado nela; N06 plantar/regar/preparar/colher; N07 comer ou descansar; N08 consultar Marcos ou casa pronta.
- Configuração opcional em `settings.firstSteps`: `enabled:false` desliga; `wood`, `stone`, `bench`, `made`, `house` trocam os ids convencionais (`madeira`, `pedra`, `bancada`, `tabua`).
- Núcleo puro em `packages/core/first-steps.ts`; o jogo alimenta com o que já aconteceu e registra `first-step.N0x` no log da run.
