import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mediaTarget} from '../tools/game-media-plugin.mjs';
import {mediaUrl,setMediaGame} from '../packages/runtime-phaser/game-media.ts';

test('a game’s own media wins, the engine’s public file is the fallback, and paths cannot escape',()=>{
  const root=mkdtempSync(join(tmpdir(),'media-'));mkdirSync(join(root,'Projects/g/media/audio'),{recursive:true});writeFileSync(join(root,'Projects/g/media/audio/a.wav'),'x');
  assert.equal(mediaTarget('/g/audio/a.wav',root),'/Projects/g/media/audio/a.wav');
  assert.equal(mediaTarget('/g/audio/b.wav?x=1',root),'/audio/b.wav?x=1');
  assert.equal(mediaTarget('/g/../secret',root),null);
  setMediaGame('g');assert.equal(mediaUrl('audio/a.wav'),'/media/g/audio/a.wav');
  setMediaGame('');assert.equal(mediaUrl('audio/a.wav'),'/audio/a.wav');
});
