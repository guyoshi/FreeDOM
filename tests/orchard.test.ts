import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {addIslandFruits} from '../examples/island/apply-fruits.ts';
import {Game} from '../packages/core/game.ts';
import {catchSpecies} from '../packages/core/fishing.ts';
import {fishItems} from '../packages/core/fish-sprite.ts';
import {FISH_DISHES} from '../examples/island/fish-cooking.ts';
import {newGame} from '../packages/core/new-game.ts';
import {addIslandWoodcutting} from '../examples/island/apply-woodcutting.ts';
import {GROWTH_TICKS} from '../examples/island/apply-cultivation.ts';
const sample=JSON.parse(readFileSync(new URL('../examples/island/default-project.json',import.meta.url),'utf8'));
const make=()=>{
  const w=newGame('blank','Pomar',20,14),m=w.project.scene;
  w.project.packs=structuredClone(sample.project.packs);
  w.project.economy=structuredClone(sample.project.economy);
  w.rules=structuredClone(sample.rules);
  m.entities.forEach(e=>delete e.behavior);m.materials=Array(m.width*m.height).fill('ilha:grama');
  m.packProps=[{id:'fruit-tree',pack:'ilha',prop:'macieira',x:10,y:8}];
  return addIslandFruits(w);
};
const advance=(g:Game,n:number)=>{for(let i=0;i<n;i++)g.tick();};
test('fruit art, six fish, edible catalogue and unlocked transfers are idempotent',()=>{
  const w=make();assert.deepEqual(addIslandFruits(w),w);
  const items=w.project.economy!.items;
  for(const id of ['maca','coco','laranja','pera','manga','ameixa',...FISH_DISHES.map(f=>f.id)])assert.ok(items.find(i=>i.id===id)?.eat?.length,id);
  for(const fish of fishItems)assert.equal(items.find(i=>i.id===fish.id)?.eat,undefined);
  assert.equal(items.find(i=>i.id==='wheat')?.eat,undefined);
  assert.equal(new Set(Array.from({length:500},(_,i)=>catchSpecies(i,0,'npc-1',w.rules.fishing))).size,6);
  assert.ok(w.rules.freeBagFood);
  w.project.economy!.inventory.start!.maca=3;
  const g=new Game(w.project,w.rules);g.exchangeItems('npc-1','inventory',{maca:3});
  assert.equal(g.sim.agentState('npc-1')!.locked?.maca??0,0);
  const a=g.sim.agentState('npc-1')!;a.attributes.food=100;g.sim.setAgent('npc-1',a);
  advance(g,10);assert.ok(g.sim.agentState('npc-1')!.inventory.maca<3);
  assert.ok(g.sim.agentState('npc-1')!.attributes.food>100);
});
test('green fruit cannot be picked; ripe fruit falls separately, regrows, and saves',()=>{
  const w=make(),g=new Game(w.project,w.rules),id='tag-p-fruit-tree';g.sim.changeItem('npc-1','machado',1);
  assert.equal(g.fruits()['fruit-tree'].length,0);
  assert.deepEqual(g.actionsAt(id).map(a=>a.label),['Cortar','Colher']);
  advance(g,41);const green=g.fruits()['fruit-tree'];assert.ok(green.length>0&&green.every(f=>!f.ripe));
  assert.throws(()=>g.orderPlacement('npc-1',id,'colher-fruta'),/maduras/);
  assert.equal(g.playerCollect({x:10,y:8}),false);
  advance(g,22);const mixed=g.fruits()['fruit-tree'];assert.ok(mixed.some(f=>f.ripe)&&mixed.some(f=>!f.ripe));assert.ok(mixed.find(f=>!f.ripe)!.size<mixed.find(f=>f.ripe)!.size);
  const resumed=new Game(w.project,w.rules,g.save());assert.deepEqual(resumed.fruits(),g.fruits());
  resumed.orderPlacement('npc-1',id,'colher-fruta');
  let count=0,shake=false,finished=false;
  for(let i=0;i<60&&!finished;i++){const ev=resumed.tick();shake||=resumed.characters().some(c=>c.workVisual?.reaction==='shake');
    for(const e of ev)if(e.type==='items.collected'){assert.ok(e.from&&e.from.y<e.at.y);count+=e.items[0].count;}
    finished=ev.some(e=>e.type==='order.done');
  }
  assert.ok(shake&&count>0);assert.equal(resumed.sim.agentState('npc-1')!.inventory.maca,count);
  assert.ok(resumed.fruits()['fruit-tree'].some(f=>!f.ripe),'unripe slots remain');
  advance(resumed,150);assert.equal(resumed.fruits()['fruit-tree'].filter(f=>f.ripe).length,4);
  resumed.orderPlacement('npc-1',id,'cortavel');advance(resumed,120);
  assert.ok(!resumed.fruits()['fruit-tree']);
  assert.ok(resumed.sim.agentState('npc-1')!.inventory.madeira>0);
});
test('grown planted tree enters orchard with no fruit and matures naturally',()=>{
  const w=make(),g=new Game(w.project,w.rules),id=g.placeItem('semente-macieira',{x:7,y:8});g.sim.changeItem('npc-1','regador',1);
  for(const stage of ['jovem-macieira','macieira']){
    g.orderPlacement('npc-1',id,'regar');
    for(let i=0;i<GROWTH_TICKS+100&&!g.map.packProps?.some(p=>p.id===id&&p.prop===stage);i++)g.tick();
  }
  assert.ok(g.map.packProps?.some(p=>p.id===id&&p.prop==='macieira'));
  assert.equal(g.fruits()[id].length,0);
  advance(g,130);assert.equal(g.fruits()[id].filter(f=>f.ripe).length,4);
});
