# O que o morador está fazendo (rótulo de atividade)

Uma linha só por morador, no cartão, na lista e no log: o que ele está fazendo
agora, dito de forma honesta. Nada de "Anda ao acaso" quando ele está vendo uma
borboleta, admirando o mar ou conversando com alguém.

## Como funciona

Cada sistema que sabe algo do morador oferece um **candidato** com prioridade
(`Game.activityCandidates`, em `packages/core/game.ts`). O quadro
(`packages/core/activity-label.ts`) escolhe o mais forte e **segura a linha por
uns 4 segundos**: candidato parecido não rouba a vez a cada tick, então a linha
conta uma historinha em vez de piscar. Urgência corta na hora; o resto espera a
linha atual terminar.

| Prioridade | Banda | Exemplos |
|---:|---|---|
| 100 | urgente | Pedindo comida, Exausto, sem lugar para dormir |
| 85 | ordem | trabalho pedido pelo jogador, Construindo, Pescando, Comendo, Descansando |
| 75 | social | Conversando com Mira, De mal com Otto, cena a dois, encontro marcado |
| 60 | rotina | atividade da rotina diária, Dormindo, Em casa fora da chuva, Olhando a chuva |
| 45 | tarefa | Levando o saco à reciclagem, Buscando ferramenta no armazém, Esperando ingredientes |
| 35 | avistamento | Viu uma borboleta, Viu um passarinho, Olhando as gaivotas |
| 25 | ambiente | Admirando o mar, Vendo o pôr do sol no mar, Olhando as estrelas, Cheirando as flores, Aquecendo as mãos na fogueira |
| 10 | parado | Anda ao acaso, Parado (fallback honesto) |

Regras de estabilidade:

- Desafiante só interrompe antes da hora se for urgente ou passar a linha atual
  por mais de 15 pontos de prioridade.
- Linha cujo fazer acabou ainda termina os ~4 segundos, depois cede.
- Avistamento e ambiente só falam quando nada mais forte está acontecendo:
  substituem o "Anda ao acaso", nunca a rotina nem uma ordem.
- Avistamento vem do mesmo wildlife determinístico que a tela desenha
  (`settings.wildlife`), bichinho a até 3,5 células. A linha sai do catálogo por
  comportamento (`SIGHTING_LABELS`); o jogo pode trocar a frase por id de
  criatura com o parâmetro de overrides de `sightingLabel`.
- Ambiente lê o lugar de verdade: água a até 2 células, flores, árvore,
  fogueira, chuva, noite, onda de calor e a hora (pôr do sol 17h–19h30). A
  escolha gira devagar, uma janela por minuto, diferente por morador.

## Sondagem: tudo que um morador pode estar fazendo hoje

- **Simulação/ordens** (`simulation.activity`): comendo, pedindo comida,
  exausto (com/sem lugar), descansando, indo descansar, buscando ferramenta,
  mochila cheia, sem caminho ao armazém, esperando ferramenta/ingredientes,
  ficando por aqui, indo, sem material, indo construir, construindo X, indo
  pescar, pescando, e o rótulo de cada interação (cortar, minerar, coletar,
  cozinhar, receitas…).
- **Rotina diária** (`daily.view`): o rótulo de cada atividade configurada no
  projeto (inclusive bloco produtivo, refeição, descanso, soneca, nadar na
  margem, conversar com cenário), Folga, Passeando perto da base, conferindo o
  serviço, vendo quem está com fome, esperando, indo conversar, conversando,
  olhando a chuva, em casa fora da chuva, indo dormir, dormindo (em casa), sem
  lugar para dormir, com frio.
- **Social**: conversa e cena a dois nomeiam o outro quando ele está ao lado;
  par que brigou hoje lê "De mal com X"; encontro marcado (`gatherings`) mostra
  o nome do encontro.
- **Lixo**: com saco cheio, levando o saco à reciclagem.
- **Bichinhos** (`wildlife`): borboleta, passarinho, gaivotas, abelhas,
  libélula, sapinho, joaninha, lagarto no sol, peixes, bichinho.
- **Ambiente**: mar, ondas, pôr do sol, estrelas, vagalumes, fogueira, flores,
  folhas, sombra no calor, chuva, tempestade.
- **Fallback**: comportamento base (anda ao acaso, patrulha, segue/foge, parado).

## Expandir

Sistema novo não briga pela linha: oferece um candidato em
`activityCandidates` com id estável e a prioridade da banda certa. Frase nova
de bichinho entra em `SIGHTING_LABELS`; frase nova de lugar entra em
`ambienceLabel` com a condição real que a sustenta. Sem condição real, sem
frase: o rótulo nunca inventa o que não está acontecendo.
