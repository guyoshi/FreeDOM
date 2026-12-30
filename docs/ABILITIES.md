# Habilidades dos moradores

Primeiro corte do plano `HABILIDADES_MORADORES.md` do jogo da ilha.

## Regra

- Ao atingir os **níveis 2 e 4 de uma profissão**, o morador tem uma escolha
  permanente entre **duas opções**, na aba Experiência da ficha.
- Nível 2: um de dois ramos.
- Nível 4: a **evolução do ramo escolhido** ou a **habilidade básica do outro
  ramo**. A habilidade não escolhida no nível 2 pode voltar no nível 4 como
  alternativa à evolução da escolhida.
- Escolha confirmada é **permanente, sem redistribuição**. A confirmação na
  ficha diz isso antes de valer; dá para adiar.
- Quem já estava acima do nível 2 ou 4 num save antigo recebe as escolhas
  retroativas pendentes, em ordem, uma vez. Níveis ganhos de uma vez decidem
  um de cada vez.
- Sem XP novo nem pontos de talento paralelos: usa a experiência e os pontos
  que já existem.

## O que entra neste corte

Só habilidades cujo sistema já funciona: ritmo de trabalho, item extra,
queima na culinária, espaços de mochila, espaço na fila de tarefas e
velocidade de andar. Números são primeiro corte, para ajustar jogando.

Não oferecidas ainda, porque o sistema não existe: **Nadar** (docs/SWIMMING.md),
rede de pesca, organizador de baús, rotina programável, trabalho autônomo em
zona designada e profissão social. Quando o sistema nascer, a habilidade
entra sem substituir escolhas já feitas.

## Rotina dentro do raio da base

A rotina de cada morador acontece num raio ao redor da base dele:
casa; sem casa, abrigo ou onde dorme; sem isso, fogueira; sem fogueira,
onde ele está. Configurável em `daily.routineRange` (padrão 48).
Lugar de rotina fora do raio não é escolhido: bloco produtivo vira folga
perto da base. Ordem do jogador não tem esse limite.

## Relacionamentos

Os pontos de relação (-100 a 100) são controle interno. O jogador vê só o
rótulo (Desafeto, Conhecido, Colega, Amigo, Melhor amigo) e os corações.
