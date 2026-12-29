# Migração do jogo para Phaser — plano e ponto de retomada

Ler antes de continuar a migração. Atualizar este arquivo ao terminar cada passo.

## Regra do criador
- O FreeDOM cria jogos Phaser; canvas só de apoio. Aproveitar primeiro o que o Phaser e o FreeDOM já têm (jogo, editor de diálogo e o resto); sugerir recursos do Phaser que melhorem visual e som.
- Cada etapa só começa quando o criador mandar.

## Onde parou (29/12/2026)
- Etapa 0 feita (ponto de retorno no GitHub, `guyoshi/FreeDOM` 376730d).
- Etapas 1 a 5 CRIADAS, falta TESTAR no PC real. Ainda não enviadas ao GitHub.
- Etapa 6 em andamento: comparação e medição feitas; falta medir com placa de vídeo e retirar o canvas (depois do teste no PC do criador).

## Como está agora
- `map-stage.ts` (runtime-phaser): tela Phaser. Chão (em blocos), objetos, construções, plantações e casas são objetos do Phaser ordenados pela linha dos pés.
- `world-items.ts`: lista do que está no mapa, preenchida por `drawScene` (`canvas.ts`). Moradores são sprites com animação do Phaser; animais são sprites ordenados com o mundo; nomes, balões e barras são objetos do Phaser (`MapStage.marks`). Casas, fogo, o que o morador faz (comer, ferramenta) e os caranguejos ainda são desenhados em 2D.
- `stage-fx.ts` e `pen.ts` (runtime-phaser): efeitos, partículas e brilhos no Phaser; chuva com emissor de partículas, clarão, tremor e vinheta. Sem a tela Phaser, o mesmo código desenha no canvas.
- `soundscape.ts` (core) e `ambience.ts` (studio): à noite a música sai e entram os grilos (crossfade de 8 s); mar, rio e fogueira pelo volume conforme a distância. O som segue em HTMLAudio (sem estéreo).
- `sunShadow` (`lighting.ts`): sombras mudam de direção e tamanho com a hora.
- Ainda em 2D, como camadas: chão de casa/áreas marcadas e a cor da noite.
- Mapa com camadas de tiles desenhadas à mão (detalhes/acima) usa o desenho antigo inteiro.
- `map-camera.ts`: câmera. `touch-gestures.ts`: toque. O canvas antigo fica transparente por cima e recebe os cliques.
- `?vista=canvas` abre a vista antiga, para comparar.

## Etapas
- [x] 0. Ponto de retorno e manter a vista atual.
- [x] 1. Base: vista Phaser no editor e no play.html, câmera, zoom, mouse, toque e controle. (TESTAR)
- [x] 2. Mundo: chão, caminhos, bordas, água, objetos, construções, plantações e profundidade como objetos do Phaser. (TESTAR)
- [x] 3. Personagens: moradores, animais, animações, balões, barras e seleção. (TESTAR)
- [x] 4. Atmosfera: dia/noite, luzes, chuva/tempestade e sombras. (TESTAR)
- [x] 5. Efeitos: coleta, pesca, evolução, partículas e raio melhorado. (TESTAR)
- [ ] 6. (canvas do jogo retirado; falta testar no PC) Fechamento: comparar lado a lado, medir no mapa 192×192, corrigir e só então retirar o canvas.
- [x] 7. Editor: regra "FreeDOM gera jogos Phaser" no `AGENTS.md`; revisar o que no editor ainda desenha o jogo em canvas.

Em cada etapa: conferir se outra IA mexeu nos arquivos, rodar `tsc`, testes e build, e testar no editor (TESTAR) e no play.html.

## Sugestões com recursos do Phaser (só com aprovação do criador)
- Etapa 4: chuva, folhas e vaga-lumes com partículas do Phaser; filtros na noite (vinheta, brilho nos lampiões, cor por horário).
- Etapa 5: raio com tremor e clarão de câmera; coleta com tweens.
- Som posicional (fogueira, mar, animais).

## Falta testar das etapas 1 a 3 (no PC do criador)
- Moradores andando, comendo, trabalhando, entrando em casa; balões, barras e animais atrás das árvores.
- Árvore balançando e caindo ao cortar, portão abrindo, plantação crescendo, desempenho.
- Controle real (ZL/ZR, analógico, cursor), tela de toque real e desempenho.
- Cena de chegada, colocar construção e marcar área na vista Phaser.

## Falta testar das etapas 4 e 5
- Visto no navegador (Chromium sem placa de vídeo): noite com vinheta, chuva, raio, coleta, e volumes do crossfade música/grilos.
- TESTAR: ouvir o crossfade e os sons de mar, rio e fogueira; sombras ao longo do dia; vaga-lumes e brilho das lamparinas; água com chuva e peixes; pesca; brilho de evolução; tremor do raio; desempenho.
- Fora do que foi feito: som de animais.

## Etapa 6 — comparação e medição (29/12/2026)
- Ilha 192×192, 1280×720, Chromium sem placa de vídeo. As duas vistas mostram a mesma cena de dia, na água, afastada e na noite com chuva.
- A vista Phaser reenviava as camadas `surface` e `above`, vazias, a cada quadro. Corrigido com `paint-watch.ts`: parado, o código caiu de 28 para 8 ms por quadro (vista antiga: 4 ms).
- O desenho em si só pode ser medido com placa de vídeo: sem ela o WebGL é emulado e a vista Phaser fica em cerca de 18 quadros/s contra 60 da antiga.
- Antes de retirar o canvas: criador comparar no PC (`play.html` e `play.html?vista=canvas`). O desenho antigo ainda é usado quando o Phaser não abre (as camadas de tiles já viraram sprites em 29/12/2026; testar num mapa real).

## Etapa 7 — onde ainda há canvas (29/12/2026, revisão por código)
Jogo (TESTAR no Studio e `play.html`):
- Miniaturas da janela de casa e minimapa: apoio de interface.

Editor (apoio, pode continuar em canvas):
- Mapa (`scene-view.ts`) e Eventos (`events-view.ts`): usam `drawScene`; não têm chuva, partículas nem efeitos do jogo.
- Efeitos (`effects-view.ts`): já usa Phaser, com o fundo pintado por `drawScene`.
- Sprites, personagens e arte: edição de imagem.

## Primeiro grupo da etapa 7 migrado (29/12/2026) — TESTAR no PC
- Casas: cada peça (parede, janelas, porta, telhado, decoração, chão do quintal) é um sprite.
- Fogo: partículas do Phaser (chama em duas cores e fumaça) e brilho com tween (`runtime-phaser/fire-fx.ts`); panela e colher são sprites.
- Ações: prato, comida, migalhas, ferramenta, gotas e vapor são sprites.
- Caranguejos da manhã: sprites.
- Visto no navegador da nuvem (cena de teste, comparando com `?vista=canvas`), de dia e de noite. Não testado no PC: pausa com o fogo aceso, porta abrindo e cozinhar na fogueira em jogo.

## Segundo grupo da etapa 7 migrado (29/12/2026) — TESTAR no PC
- Noite: escuridão e luzes compostas pelo Phaser (`runtime-phaser/light-fx.ts`, textura dinâmica); brilho quente e luar são objetos com soma de cor.
- Áreas marcadas, obras e prévia de construção: sprites.
- Camadas de tiles desenhadas à mão: cada tile é um sprite; esses mapas não caem mais no desenho antigo.
- Visto no navegador da nuvem, comparando com `?vista=canvas` (noite, dia, áreas marcadas e uma camada de detalhes de teste). Não testado: construir em jogo, mapa real com tiles desenhados à mão, desempenho.

## Problemas conhecidos (não são da migração)
- `tests/renewal.test.ts` não termina com o código atual.
- 2 testes de `tests/orchard.test.ts` falham.

## Sobras da pintura por cima (29/12/2026) — TESTAR no PC

- Retângulo de seleção, carimbos de tileset e objetos simples do mapa agora são sprites.
- Comparado na nuvem com `?vista=canvas`: seleção e carimbo iguais. Objetos simples não vistos rodando.

## Vista 2D do jogo removida (29/12/2026, a pedido do criador)

- O jogo é desenhado só pelo Phaser; `?vista=canvas` e a reserva para quando o Phaser não abre deixaram de existir. Trechos acima que citam comparar com a vista antiga são histórico.
- Os editores continuam usando o desenho 2D (`drawScene`).
- Cópia anterior: `backups/sim-view.antes-remover-2d.ts.txt`. TESTAR no PC.

## Separação motor × jogo (pedido do criador, 29/12/2026)

1. Arte e áudio do jogo em `Projects/<id>/media/`, carregados por `/media/<id>/…` — CRIADO, TESTAR no PC.
2. Arte em código: peixes e armazém saíram do motor (o jogo já os guarda no `.freedom.json`; instaladores leem os PNGs de `examples/island`) — CRIADO, TESTAR no PC. A `Ilha_Base` também saiu (jogo novo começa só com a Base de 32 tiles) — CRIADO, TESTAR no PC. A demo com alguns sprites fica para a etapa 4.
3. Regras e nomes da ilha virarem configuração do jogo — CRIADO, TESTAR no PC. Preços e materiais das casas em `settings.houses` e a lista de flores/cogumelos em `settings.limits.flowerProps` (valores da ilha em `examples/island/game-rules.json`); sem eles, tudo é de graça. Mensagens do motor ficaram neutras. O botão "Atualizar conteúdo da ilha" e o exemplo da ilha saem na etapa 4.
4. Motor só com uma demo básica — CRIADO, TESTAR no PC. A demo é `examples/demo`. O conteúdo da ilha saiu do motor em 29/12/2026 (foi para `Projects/island-demo`: `ferramentas/`, `tests/`, `docs/motor/`); o botão "Atualizar conteúdo da ilha" foi removido. Os testes que leem o jogo vão junto; rodar com `node --test Projects/island-demo/tests/*.test.ts`.
5. Nomes de desenhos que estavam fixos no motor: ninhos, colmeias e formigueiros em `settings.nature.names` (opcional; sem ele valem os nomes atuais); o portão que abre é qualquer item com peça `gate` cujo pacote tenha o desenho `-h-aberto`/`-v-aberto` — CRIADO, TESTAR no PC.
6. Móveis do jogo em `settings.houses.items` (id, nome, tamanho, lugar, filtros, preço, giro); o motor só traz os itens básicos. `packages/core/house-catalog.ts` não é mais usado e pode ser apagado. As texturas de parede e piso do jogo ficam em `settings.houses.paints` (id, nome, preço); o motor só traz as básicas, grátis se o jogo não der preço — CRIADO, TESTAR no PC.

Só a etapa 1 foi autorizada.
