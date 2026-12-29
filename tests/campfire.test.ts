import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';

const load=()=>{
  const d=JSON.parse(readFileSync(new URL('../Projects/island-demo/island-demo.freedom.json',import.meta.url),'utf8'));
  const s=d.project.scene,who=s.entities[0];
  (s.packProps??=[]).push({id:'fogo-teste',pack:'ilha',prop:'fogueira',x:who.x+1,y:who.y});
  (s.objects??=[]).push({id:'fogo-teste',type:'campfire',x:who.x+1,y:who.y});
  return {g:new Game(d.project,d.rules,undefined,()=>.5),x:who.x+1,y:who.y};
};

test('fogueira apagada de dia; na chuva não se cozinha nela',()=>{
  const {g,x,y}=load();
  assert.equal(g.fireState(x,y),'off');
  const dish=g.rules.objectTypes.find(t=>t.id==='campfire')!.interactions.find(i=>i.id.startsWith('receita'))!.id;
  Object.defineProperty(g,'weather',{get:()=>'rain'});
  assert.throws(()=>g.sim.order({kind:'interact',agentId:g.characters()[0]!.id,objectId:'fogo-teste',interaction:dish}),/Chove/);
  assert.equal(g.fireState(x,y),'off');
});
