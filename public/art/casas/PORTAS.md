# Animações das portas das casas

Os sprites estáticos `porta_simples.png` e `porta_arco.png` permanecem inalterados. Para cada modelo há uma folha RGBA de 144 × 72: três quadros de 48 × 72, alinhados à mesma base e com a moldura imóvel. O quadro 0 é idêntico ao PNG estático, o 1 representa a folha entreaberta para dentro, o 2 a folha totalmente aberta. Todos os quadros são cinza neutro e tintáveis.

## Contrato de arte / integração

`portas_animacao.json` é um manifesto de referência para quem implementar o sistema das casas (não é um schema de runtime já integrado).

- No Phaser, carregar as folhas com frameWidth=48 e frameHeight=72.
- Abrir: quadros 0 → 1 → 2, 8 fps, sem loop.
- Manter o quadro 2 enquanto houver um morador atravessando o vão. Fechar: 2 → 1 → 0, após concluir a travessia.
- `*_entrada.png`: máscara visual RGBA, branca na área visível do vão escuro e transparente fora. Coordenadas relativas à mesma imagem de 48 × 72. Usar sua opacidade apenas para a parte da travessia no interior do vão; nunca recortar o NPC enquanto ainda estiver do lado de fora.
- Aproximar pelo ponto `threshold` em frente à soleira, esperar abertura, caminhar para `inside` de forma contínua. Ao cruzar a soleira, renderizar o ator diante do fundo escuro e dentro da máscara do vão, deixando moldura e folha aberta ocultarem o que excede a passagem. O ator desaparece/entra no interior só após atravessar, não ao chegar à frente da casa.
- A mudança de cena, caminho, ocupação, colisões, concorrência de moradores, interrupções e fechamento ficam a cargo do sistema existente/de casas; esses arquivos não implementam regras de jogo. Na saída, usar o fluxo inverso, com a porta aberta durante a travessia.

A arte foi validada localmente por composição e igualdade de pixels da moldura e do primeiro quadro; a entrada animada de um morador em jogo ainda deve ser testada quando a lógica estiver disponível.
