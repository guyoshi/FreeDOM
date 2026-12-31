# Cachoeira

Paredão de pedra com a água caindo na face, sem altura no motor: o desnível
vem do desenho. A arte traz a queda animada; a engine põe o que a folha não
pode: espuma e névoa de água no pocinho da base e o som de água perto.

## Formato da arte (para quem gera o sprite)

- Folha horizontal de **4 quadros**, paredão de **6×5 quadrados**, face
  virada para baixo na tela.
- Mato e pedras no topo parados; **só a água muda** entre os quadros.
- O pocinho fica logo abaixo da base, fora da arte: é onde a espuma nasce
  e de onde o rio segue.

## Ficha do prop

```json
{"id":"cachoeira","name":"Cachoeira","image":"paredao","x":0,"y":0,
 "w":6,"h":5,"footprint":{"w":6,"h":5},"effect":"waterfall",
 "collision":"full","frames":4,"fps":8,"category":"natureza"}
```

- `collision:"full"` com footprint cobrindo a arte: ninguém atravessa nem
  anda atrás do paredão. O pocinho embaixo continua livre.
- `waterfallProblems(def)` em `packages/core/waterfall.ts` confere a ficha e
  diz em palavras simples o que falta. Sem a arte colocada no mapa, nada
  quebra e nenhum efeito aparece.

## Efeitos da engine

- **Espuma**: anéis se espalhando no pocinho, respingos onde a queda bate e
  baforadas de névoa subindo e derivando ao redor da base, mais fracos à
  noite (`packages/studio/particles.ts`).
- **Som**: loop real `audio/amb/cachoeira.ogg` da biblioteca, nível pela
  distância da câmera até a base: cheio no pocinho, some a 14 quadrados,
  abafado dentro de casa como o resto do mundo
  (`packages/core/waterfall.ts`, `packages/studio/ambience.ts`).

## Ilha: onde entra

Começo do rio do norte, ao lado do lago e da pedreira (ponto 1 do mapa):
âncora sugerida x≈90, y≈57, pocinho embaixo e o rio seguindo para sudeste.
A cachoeira explica a água que hoje nasce do nada.
