import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {GAME_SOUNDS,WORK_SOUNDS} from '../packages/studio/game-sfx.ts';
test('every game sound has its file',()=>{
  for(const sound of Object.values(GAME_SOUNDS))assert.ok(existsSync('public/'+sound.src),sound.src);
  for(const name of Object.values(WORK_SOUNDS))assert.ok(name in GAME_SOUNDS);
});
