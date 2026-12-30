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

A escolha é feita antes do sorteio, não depois: só entra atividade com
lugar que existe de verdade (construção pronta, plantação, objeto, terreno),
dentro do raio, alcançável por caminho real e perto o bastante para a
caminhada caber no tempo que resta do período e no tempo de permanência —
ninguém atravessa a ilha por dez segundos, e bloco produtivo precisa
terminar antes do período virar. O peso cai com a distância, então lugar
perto da base ganha do longe: vila perto do rio, da pedreira ou do pântano
entra na rotina, longe não entra. Ingrediente do bloco produtivo (`uses`)
é conferido na escolha, junto do estoque cheio, não na chegada. Sem lugar
alcançável, vira passeio ou folga perto da base, com rótulo honesto.

## Relacionamentos

Os pontos de relação (-100 a 100) são controle interno. O jogador vê só o
rótulo (Desafeto, Conhecido, Colega, Amigo, Melhor amigo) e os corações.

## Efeitos reais (auditoria 30/12/2026)

Cada habilidade faz o que o nome diz, no sistema real:

- **Horta organizada**: preparar solo prepara também o próximo quadrado
  selecionado da mesma tarefa, na mesma ação.
- **Cuidador da horta**: livre, sem ordem e fora de necessidade crítica,
  rega e colhe plantações maduras dentro do raio da rotina. A escolha do
  jogador é a autorização; ordem do jogador interrompe.
- **Trabalhador nato**: +1 espaço na fila; o save aceita a fila expandida
  (o esquema não limita mais em 3).
- **Pescador paciente / nato**: a espera da pescaria encurta. **Mãos firmes /
  de pescador**: o peixe escapa menos, e às vezes vem um a mais.
- **Trabalhador em equipe**: ritmo extra só em obra com companhia; sozinho
  não muda nada.
- **Aproveitamento**: chance de recuperar um material comum da obra ou da
  receita. **Especialista em reparos**: conserto com metade do material
  (nunca zero) e metade das moedas.

Níveis 1, 3 e 5 seguem automáticos pelo bônus da profissão (ritmo, item
extra, caminhada). Escolhas dos níveis 2 e 4 são permanentes, podem ser
adiadas e chegam retroativas em ordem para saves antigos.

## Ritmo rumo às ~50 horas

Conta atual, sem ajuste arbitrário: 8 áreas × 1.000 pontos = 80 barras de
100. A barra custa `150 + 30 × barras já cheias`, total de **106.800 XP**
para maximizar o primeiro morador (menos talento inicial). A 15 XP médios
por ação são ~7.120 ações, ou ~142 ações por hora em 50 h — um ciclo de
~25 s por ação contando caminhada. É plausível, mas **não medido em
partida**: a prática exigida (300 ações por área no nível 5, 3.000 passos
em Exploração) não é o gargalo, o XP é. Ajustar só depois de medir partidas
reais (HT09 do planejamento do jogo), sem multiplicador no chute.
