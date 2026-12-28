# Construção

Estado: **TESTAR** (testes automáticos e navegador; falta validar no PC e no controle do Switch).

- Menu Construir (martelo): categorias, espaço ocupado, materiais e horas.
- Colocação: desenho da construção segue o cursor; vermelho quando há água, grama alta, caminho, objeto, alguém ou nenhum acesso.
- Depois de colocar: janela de quem constrói (livres primeiro). Também dá para mandar pelo NPC: Ordem e clique em "Construir" na obra.
- Materiais saem das mochilas dos construtores (somadas) quando a obra começa. Sem material: parado, com balão pulsando.
- Velocidade: 1º 100%, 2º +70%, 3º +50%; habilidade `construir` soma 10% por nível.
- Armazém pronto: clicar abre a tela Armazém.
- Sem rotação (não há arte girada).

Instalar num projeto: `node examples/island/apply-construction.ts <arquivo.freedom.json> --write` (faz backup).
Código: `packages/core/construction.ts`, `packages/runtime-phaser/build-hud.ts`.
