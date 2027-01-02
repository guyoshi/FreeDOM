# Estúdio visual de sprites v0.6

No Studio (`index.html`): Personagens → Imagem e quadros (avançado) → **Ferramenta completa de recorte** — é o único lugar do estúdio visual de sprites; não há página separada. Para usar o processamento local, execute tools/bat/setup-sprites.bat (Python 3.12, Pillow, OpenCV); inicie pelo start.bat. A interface funciona no Vite local, não requer IA nem serviço externo.

1. Importe PNG/WebP/JPEG (até 12 MB).
2. Selecione linhas/colunas ou detecção de regiões; opcionalmente cor de fundo plana, tolerância e margem.
3. Processar chama a mesma função tools/sprites/pipeline.py, via bridge Python restrito a localhost. Não sobrescreve fonte.
4. Clique nos quadros para formar sequência, remova ou mova quadros, ajuste FPS, loop, pivô, reproduza. Salve clips separados (walk-down, walk-up etc.). O pivô é exibido sobre a prévia.
5. Verificar caminhada chama walk_review.review e indica quadros repetidos ou pouco movimento na região inferior. Não identifica anatomia de pernas.
6. Exporte sheet.png e sprites.json, juntos; reabra os dois para editar animações. As imagens dos quadros não precisam ser duplicadas: são retângulos de atlas. O JSON tem schemaVersion 1, manifest e animations. A função validateAnimations valida FPS, pivôs, IDs e referências.
7. packages/runtime-phaser/sprite-animations.ts registra atlas e clips no Phaser depois de carregar a imagem, usando IDs/namespaces e pivôs. Integração visual por entidade e catálogo de assets do projeto são incrementos futuros.

Limites: sem desenho de pixels, edição de anatomia, remoção semântica de fundos complexos ou criação automática de poses ausentes. Não exportar como aprovado sem revisão. O editor usa um bridge de autoria local, não distribua o servidor Python/Vite junto ao jogo. O build estático das telas não executa processamento sem o servidor local. A IA pode usar a CLI Python equivalente quando não houver interface.

## Trocar sprite, em Personagens (Estado: TESTAR)

Fluxo do dia a dia: importar PNG/WebP (até 2 MB), formato sugerido pelo tamanho, fundo liso removido, prévia andando e parado nas 4 direções, velocidade, posição dos pés e avisos (direção faltando, quadro vazio, pés desalinhados, fundo sobrando). Regras em `packages/core/sprite-check.ts`. A aba Sprites saiu do menu.
