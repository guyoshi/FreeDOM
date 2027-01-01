# Jornada da Ilha

Uma janela só, três abas: **Marcos**, **Descobertas** e **Coleções**.
O botão abaixo do relógio abre em Marcos; o botão inferior e a tecla B abrem
em Coleções. Não há tela separada de Coleção nem de Marcos.

## Marcos

`settings.milestones` (ou o perfil de progressão do jogo) continua sendo a
fonte única: lista com dia mínimo, objetivos obrigatórios, opcionais com
`choose` (bastam k de m, qualquer combinação — especialização sem obrigação
de um caminho só) e desbloqueios de construção, oferta, móvel e natureza.
Obrigatório só quando é fundamental; o resto é alternativa.

**Segredo na fonte:** tudo depois do próximo marco sai do core como `???`,
sem nome, ícone, metas, desbloqueios nem dia (`Game.milestoneView()`).
Tooltip, leitor de tela e inspeção não têm o que vazar. Alcançar um marco
revela exatamente o próximo. Modo DEV/tudo liberado revela, porque é teste.

Marco alcançado vira popup de descoberta do gerenciador central
(`docs/NOTIFICATIONS.md`), com os desbloqueios agrupados numa apresentação
só; descoberta menor vira aviso superior. Nada duplicado, nada durante
cutscene/fade.

## Descobertas

Linha do tempo montada do save (`Game.journeyView()`): primeira vez de item,
receita e natureza (dia guardado na coleção), primeiros passos aprendidos e
marcos alcançados (dia em `milestones.reachedDay`, ausente em save antigo).
Acontecimento importante continua relível aqui mesmo se o jogo fechar.

## Coleções

A coleção automática de sempre (`docs/COLLECTION.md`), agora com dia da
descoberta, fonte de obtenção derivada dos dados reais (oferta da Loja,
marco, estação, horário, chuva, receita, exploração) e ponto de novidade
por aba. Não descoberto: nome e descrição mascarados no core, só pista
genérica. Save antigo nasce tudo visto, sem pontinho retroativo; descoberta
nova acende até abrir a aba. Progresso por guia e grupo sai de
`journeyView().collection.groups`.

Descobertas independentes (peixe raro, flor especial, fenômeno, fruta
dourada, receita experimental, objeto na praia, evento sazonal) não ganham
trava de marco além das condições próprias que já têm.

## Progressões paralelas

As áreas individuais (agricultura, coleta, mineração, pesca, culinária,
fabricação, construção, relacionamentos, decoração, exploração, fauna e
flora) evoluem pelos sistemas que já existem — habilidades e pontos do
morador, coleção, receitas, amizade — sem uma segunda barra de nível da
ilha. Os marcos são a evolução da comunidade, não a única fonte de
progresso, e o jogo continua depois do último marco.

## Arte autorada dos marcos

Cada marco aceita `image` opcional (caminho relativo à mídia do projeto, SVG/PNG/WebP; por exemplo `art/marks/start.svg`) além de `icon` (emoji de fallback). A Jornada usa a mesma arte na lista, no detalhe e no histórico de descobertas. Se o arquivo falhar, volta ao emoji ou bandeira. Marco secreto não transmite caminho de imagem no core, não carrega arte e mostra interrogação. Nenhum asset específico de jogo vive no motor.
