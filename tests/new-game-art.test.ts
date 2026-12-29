import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,gameTemplates} from '../packages/core/new-game.ts';
test('a new game starts with the engine base tileset only, none of the island art',()=>{
  for(const t of gameTemplates){
    const p=newGame(t.id,'Teste').project;
    assert.deepEqual(p.packs??[],[]);assert.ok(p.tilesets?.some(s=>s.id==='base'),t.id);assert.ok(!JSON.stringify(p.scene).includes('ilha:'),t.id);
    assert.ok(p.scene.tiles.every(x=>x==='ts-base-0'),t.id); // grass, not an empty black map
  }
});
