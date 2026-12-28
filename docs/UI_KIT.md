# Kit de interface e jogo fora do Studio

## Kit (`packages/runtime-phaser/ui-kit.ts` + `ui-kit.css`)

Peças para qualquer tela de jogo: `windowBox`, `tabs`, `button`, `off`, `bar`, `icon`, `face`, `chip`, `hint`, `fitStage` (desenho em 1280×800 escalado), `applyColors`. Sem regras de jogo. Use as peças antes de criar outras.

- Raiz com a classe `gh`; cores em `--gk-ink`, `--gk-panel`, `--gk-accent`, `--gk-good`, `--gk-track`.
- Dicas de botão (`chip`, `hint`) só aparecem com controle (`body[data-device=pad]`, ver `runtime-phaser/input.ts`). O CSS que as esconde está em `ui-kit.css`.

## Ajustes por projeto (`project.hud`, esquema em `core/hud.ts`)

`colors`, `peopleLabel` e `skills` (até 6). A HUD de gestão aparece quando o projeto tem `economy`.

## Jogo fora do Studio

`npm run dev` e abrir `/play.html?projeto=Projects/<id>/<id>.freedom.json`. Sem parâmetro, procura `jogo.freedom.json` ao lado da página ou pede o arquivo. `npm run build` gera `dist/play.html`; para publicar, coloque o projeto como `dist/jogo.freedom.json`. Usa a mesma tela do TESTAR (`studio/sim-view.ts`) e salva em `localStorage` separado por projeto.
