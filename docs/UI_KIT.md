# Kit de interface e jogo fora do Studio

## Kit (`packages/runtime-phaser/ui-kit.ts` + `ui-kit.css`)

Peças para qualquer tela de jogo: `windowBox`, `tabs`, `button`, `off`, `bar`, `icon`, `face`, `chip`, `hint`, `fitStage` (desenho em 1280×800 escalado), `applyColors`. Sem regras de jogo. Use as peças antes de criar outras.

- Raiz com a classe `gh`; cores em `--gk-ink`, `--gk-panel`, `--gk-accent`, `--gk-good`, `--gk-track`.
- Dicas de botão (`chip`, `hint`) só aparecem com controle (`body[data-device=pad]`, ver `runtime-phaser/input.ts`). O CSS que as esconde está em `ui-kit.css`.

## Ajustes por projeto (`project.hud`, esquema em `core/hud.ts`)

`colors`, `peopleLabel` e `skills` (até 6). A HUD de gestão aparece quando o projeto tem `economy`.

## Jogo fora do Studio

`npm run dev` e abrir `/play.html?projeto=Projects/<id>/<id>.freedom.json`. Sem parâmetro, procura `jogo.freedom.json` ao lado da página ou pede o arquivo. `npm run build` gera `dist/play.html`; para publicar, coloque o projeto como `dist/jogo.freedom.json`. Usa a mesma tela do TESTAR (`studio/sim-view.ts`) e salva em `localStorage` separado por projeto.

## Pausa e Configurações

Telas fixas da engine (`runtime-phaser/game-menus.ts`), abertas pela HUD com `hud.show('pause')`. Pausa: Continuar, Salvar, Configurações e Sair. Usadas quando o projeto tem HUD e não desenhou um menu de pausa próprio.

Volume fica em `core/audio-prefs.ts`; as demais escolhas em `core/player-prefs.ts`. Velocidade do cursor, vibração e troca de botões aparecem como "Em breve".

Os menus são sempre de vidro: painel creme levemente transparente com o cenário embaçado atrás, inclusive botões do título. Não há modo clássico nem opção nas Configurações; a qualidade Leve mantém a transparência e desliga só o embaçado.

Estado: TESTAR (verificado em navegador automatizado; falta jogar com controle real e ouvir o som).
