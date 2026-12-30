# Rotinas diárias dos moradores

A rotina é vida acontecendo, não automação. Ordem do jogador vem primeiro; fome e
energia críticas interrompem; chuva segue a ficha de cada um; lugar que ainda não
existe vira passeio; atrasou e o bloco passou, entra direto no bloco atual, sem
tentar recuperar o que perdeu.

## Bloco produtivo

Uma atividade pode ter `produce: {item, count, uses?, stockBelow?}`:

- no máximo **um bloco produtivo por morador por dia**, rendimento pequeno;
- só produz terminando a atividade num lugar real que existe no mapa;
- o resultado vai para o estoque compartilhado (armazém, ou inventário se cheio);
- `uses` é gasto do estoque; sem ingrediente, nada é produzido nem gasto;
- `stockBelow` evita empilhar: estoque cheio transforma o bloco em vida comum,
  com o rótulo de `instead`;
- humor baixo também troca o bloco produtivo por folga;
- cada produção entra no log da run como `resident.produce`, com hora do jogo.

## Tema do dia, refeição e folga

- `theme` em atividades do mesmo período: uma escolha vale o dia inteiro e nunca
  repete o tema de ontem (ex.: dia de pesca, dia de panela).
- `meal: true` e `rest: true`: ao se acomodar no bloco, recupera um pouco de
  comida/energia, além das necessidades críticas que já interrompem sozinhas.
- Conversar com cenário (`chat: true`) acontece ao lado do alvo, na mesma linha,
  de perfil, com balão de pontinhos — nunca em cima nem embaixo, para os dois
  ficarem visíveis.

Os horários, lugares, itens e personalidades são dado do jogo em `project.daily`;
a engine só conhece o tronco comum acima.

- `swim: true`: rotina de nadar planejada — por ora margem da água, peso 3× em
  onda de calor (docs/SWIMMING.md).
