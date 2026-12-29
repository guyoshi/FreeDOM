import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {GAME_SOUNDS,WORK_SOUNDS} from '../packages/studio/game-sfx.ts';
test('every game sound has its file',()=>{
  // The action sounds live with the game (Projects/<id>/media), which is not part of the engine's repository.
  const game='Projects/island-demo/media/';
  for(const sound of Object.values(GAME_SOUNDS))if(existsSync(game)||!sound.src.startsWith('audio/jogo/'))assert.ok(existsSync(game+sound.src)||existsSync('public/'+sound.src),sound.src);
  for(const name of Object.values(WORK_SOUNDS))assert.ok(name in GAME_SOUNDS);
});
