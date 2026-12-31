# Fotos do mapa (CaptureFrame)

Base de foto do palco Phaser (`packages/runtime-phaser/map-stage.ts`, geometria
pura e testável em `packages/runtime-phaser/capture-frame.ts`). Um objeto
`CaptureFrame` do Phaser 4.3 é mostrado por um único render, com
`forceComposite` ligado só nesse render, e a textura capturada é recortada
para um canvas comum. Sem WebGL, a foto volta `undefined` e quem chamou usa a
reserva. Fotos enfileiram: uma foto de área pega a câmera emprestada e devolve
scroll, zoom, viewport e `forceComposite` exatamente como achou.

## Mapa da garrafa

`stage.capture(area, 480, 320)` fotografa uma área do mapa em tiles. O objeto
de captura fica abaixo da névoa (6.5) e da noite (7), então a foto sai limpa:
sem névoa, sem escuridão, sem balões, nomes ou contornos de seleção. Quem
chama repinta a área antes (`sim-view.ts` pinta a área do baú mesmo fora da
tela, com luz de dia, e o loop fica parado durante a foto), e o X vermelho é
desenhado sobre a foto, no centro da célula marcada. O sépia de pergaminho é
o filtro do cartão (`game-hud.css`). Sem WebGL, volta o desenho antigo de
cor chapada com props.

## Miniatura do save

`stage.captureVisible(320, 180)` fotografa o quadro visível, recortado no
centro para 16:9, acima da névoa e da noite (o clima do momento fica) e
abaixo dos balões. A HUD em HTML nunca entra. Ao salvar, a miniatura vai
para a camada de saves (IndexedDB, ver docs/SAVE.md) na chave do slot mais
`:thumb`, como WebP pequeno, ao lado do save e não dentro dele: cada slot
das três ilhas tem a sua, e as telas de Salvar/Carregar leem a foto do
cartão quando ela existe. Falhar a foto nunca trava o salvamento.

## Futuro

Foto da casa nova e cartão-postal da ilha usam a mesma base: área ou quadro
visível, tamanho de saída e o que desenhar por cima são de quem chama.
