# Abrigos iniciais da ilha — primeira leva

Arte autoral no mesmo estilo da ilha, em `public/art/casas/`, PNG RGBA. A referência gerada original está preservada na conversa/Library.

- `tenda.png` (96×96): exterior inicial para um morador; footprint proposta 2×2.
- `interior_tenda.png` (96×144): cutaway vazio da lona; o modelo usa um único saco, colocado como prop separado, e uma passagem estreita. Não há espaço para outros móveis, nem troca de texturas da tenda.
- `saco_dormir.png` (48×96): saco de dormir visível na tenda e reutilizável como item. Ícones separados `icone_tenda.png` e `icone_saco_dormir.png` (48×48).
- `interior_casa_nivel1.png` (240×288): **referência visual** vazia, não usar como fundo fixo do mapa. O modelo real tem 5×4 quadrados de piso (5×6 incluindo parede de 2 quadrados), saída na base e nenhum móvel. Piso e parede são tilesets independentes, portanto podem ser trocados sem desenhar novamente a casa. Descoberta/desbloqueio da textura em jogo fica para o sistema de habitações.

## Aplicação

Studio → Sistemas → Geral → Atualizar conteúdo da ilha. Prévia valida o projeto, aplicação com backup/undo preserva mapa existente e itens/mapas de mesmo ID. Adiciona os dois mapas-modelo em Habitações / Modelos, o pacote visual, dois tilesets, oito móveis editáveis da leva C e duas ofertas no comércio existente. Tenda e saco podem ser comprados pelo comércio normal usando sua moeda atual. Valores de teste provisórios: 120 pela tenda, 35 pelo saco, 1 unidade por compra. Não duplica receitas ou inventário. A tenda-modelo já vem com um saco como prop; o saco comprado separadamente permanece no inventário até a integração de mobília.

## Próxima integração — sistema de habitações

O modelo de dados `content.json` inclui entrada/saída, slot de saco, permissões de decoração e IDs. Esta é configuração de autoria, **não um schema de runtime novo**. Separar visualização da movimentação: o modo observador não deve teletransportar Lino ou outro morador ao clicar em uma casa. Criar uma instância de mapa a partir do template por abrigo colocado/construído, com associação estável à construção, proprietário e estado salvo; usar a navegação existente para mundos quando aplicável. Clicar em casa/tenda abre a vista do interior da instância, retorno à posição exterior; moradores entram e saem por tarefa/caminho até o vão e respeitam a sequência em `public/art/casas/PORTAS.md`. A simulação continua fora da residência. Não criar um mapa global compartilhado por todas as tendas.

- Tenda: compra pelo comércio, instalação em área livre, interior com saco único (incluso como móvel, sem estoque extra), nenhuma instalação de mobília, piso ou parede adicional. Saco também vendido separadamente; pode ser usado como móvel de descanso em abrigo que aceite o item. Não permitir sobreposição com personagem/objeto nem bloquear saída.
- Casa nível 1: um cômodo vazio; piso e parede têm slots de aparência independentes. Texturas só ficam disponíveis após desbloqueio conforme regra do jogo. Trocas preservam objetos, colisões, posição e saída. Mobília decorável, validando footprint e caminho da entrada.
- Quando a implementação de casas estiver disponível, associar os itens ao fluxo de instalação existente, não criar um segundo sistema de colocação. Não habilitar a compra como colocação genérica de semente: a validação atual não garante a criação de mapa de instância nem as regras de decoração. Não colocar a tenda no mapa do autor automaticamente.

**Estado:** arte, carrinho de compra e mapas-modelo configurados e validados; instâncias jogáveis, clique para entrar/sair, colocação de mobília e descobertas ainda aguardam o módulo de habitações. Não alterar a lógica concorrente de moradores/desbloqueios (ver docs/RESIDENT_UNLOCKS.md).
