# Nadar (planejado)

Hoje só existe a rotina: atividade com `swim: true` em `project.daily` leva o
morador até a margem (`at: ["agua"]`/`["praia"]`, lugares `shore`) e ele fica na
beira da água pelo tempo do bloco. Em onda de calor essa escolha pesa 3× mais.
Ninguém entra na água ainda.

Exemplo de dado do jogo:

```json
{ "label": "Nadando", "at": ["agua", "praia"], "swim": true, "stay": 45, "weight": 1 }
```

## Dinâmica a criar (a pedido do criador)

1. **Quem sabe nadar:** campo no perfil/ficha (`swims: true/false`); quem não
   sabe fica na margem, molha os pés, não entra. Espécie aquática em terra não
   existe no elenco; nadar é habilidade, não espécie.
2. **Entrar e sair:** célula de água rasa (`wade`) como porta; caminho na água
   só em células marcadas nadáveis (lago, rio calmo, beira do mar), nunca mar
   aberto/fundo. Sair pela margem mais perto; ordem do jogador interrompe e ele
   volta nadando até a margem.
3. **Estado nadando:** velocidade própria (mais lenta que andar), sprite só com
   cabeça/ombros fora da água + ondinhas, sem animação nova de corpo inteiro no
   começo; balão e nome continuam visíveis.
4. **Efeitos:** refresca — zera a exposição ao calor enquanto nada e por um
   tempo depois (molhado); gasta um pouco de energia; humor sobe para quem
   gosta. Chuva/tempestade: sai da água. Noite: só quem é noturno.
5. **Segurança do desenho:** sem afogamento, sem morte, sem ficar preso —
   pathfinding na água com saída garantida ou ele não entra.
6. **Rotina:** bloco de nadar mais frequente no calor (já pesa 3×), Dora de
   molho vira nadar de verdade; quem não sabe, margem.

Nada disso está programado além da rotina na margem acima.
