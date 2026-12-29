# Migração do jogo para Phaser — plano e ponto de retomada

Ler antes de continuar a migração. Atualizar este arquivo ao terminar cada passo.

## Regra do criador
- O FreeDOM cria jogos Phaser; canvas só de apoio. Aproveitar primeiro o que o Phaser e o FreeDOM já têm (jogo, editor de diálogo e o resto); sugerir recursos do Phaser que melhorem visual e som.
- Cada etapa só começa quando o criador mandar.

## Onde parou (29/12/2026)
- Etapa 0 feita (ponto de retorno no GitHub, `guyoshi/FreeDOM` 376730d).
- Etapas 1 e 2 CRIADAS, falta TESTAR no PC real. Ainda não enviadas ao GitHub.
- Próxima: etapa 3 (não autorizada ainda).

## Como está agora
- `map-stage.ts` (runtime-phaser): tela Phaser. Chão (em blocos), objetos, construções, plantações e casas são objetos do Phaser ordenados pela linha dos pés.
- `world-items.ts`: lista do que está no mapa, preenchida por `drawScene` (`canvas.ts`). Personagens, casas e fogo ainda são desenhados em 2D, um canvas por coisa (etapas 3 e 5).
- Ainda em 2D, como camadas: chão de casa/áreas marcadas, balões, textos, efeitos, noite, luz das lamparinas e partículas.
- Mapa com camadas de tiles desenhadas à mão (detalhes/acima) usa o desenho antigo inteiro.
- `map-camera.ts`: câmera. `touch-gestures.ts`: toque. O canvas antigo fica transparente por cima e recebe os cliques.
- `?vista=canvas` abre a vista antiga, para comparar.

## Etapas
- [x] 0. Ponto de retorno e manter a vista atual.
- [x] 1. Base: vista Phaser no editor e no play.html, câmera, zoom, mouse, toque e controle. (TESTAR)
- [x] 2. Mundo: chão, caminhos, bordas, água, objetos, construções, plantações e profundidade como objetos do Phaser. (TESTAR)
- [ ] 3. Personagens: moradores, animais, animações, balões, barras e seleção.
- [ ] 4. Atmosfera: dia/noite, luzes, chuva/tempestade e sombras.
- [ ] 5. Efeitos: coleta, pesca, evolução, partículas e raio melhorado.
- [ ] 6. Fechamento: comparar lado a lado, medir no mapa 192×192, corrigir e só então retirar o canvas.
- [ ] 7. Editor: regra "FreeDOM gera jogos Phaser" no `AGENTS.md`; revisar o que no editor ainda desenha o jogo em canvas.

Em cada etapa: conferir se outra IA mexeu nos arquivos, rodar `tsc`, testes e build, e testar no editor (TESTAR) e no play.html.

## Falta testar das etapas 1 e 2 (no PC do criador)
- Árvore balançando e caindo ao cortar, portão abrindo, plantação crescendo, desempenho.
- Controle real (ZL/ZR, analógico, cursor), tela de toque real e desempenho.
- Cena de chegada, colocar construção e marcar área na vista Phaser.

## Problemas conhecidos (não são da migração)
- `tests/renewal.test.ts` não termina com o código atual.
- 2 testes de `tests/orchard.test.ts` falham.
