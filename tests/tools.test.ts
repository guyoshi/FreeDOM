import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandWoodcutting,TREE_WOOD,STUMP_WOOD} from '../examples/island/apply-woodcutting.ts';
import {addIslandTools,ISLAND_TOOLS} from '../examples/island/apply-tools.ts';
import type {SimEvent} from '../packages/core/simulation.ts';
const make=()=>{
  const w=newGame('blank','Ilha',20,14),m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');m.entities.forEach(e=>delete e.behavior);
  m.packProps=[{id:'tree-test',pack:'ilha',prop:'arvore',x:10,y:8}];
  return addIslandTools(addIslandWoodcutting(w));
};
const run=(g:Game,n:number)=>{const all=[];for(let i=0;i<n;i++)all.push(...g.tick());return all;};
const missing=(all:ReturnType<typeof run>)=>all.filter(e=>e.type==='items.missing') as Extract<SimEvent,{type:'items.missing'}>[];
test('tools start in the player inventory and the installer is idempotent',()=>{
  const w=make(),g=new Game(w.project,w.rules);
  for(const t of ISLAND_TOOLS)assert.equal(g.store!.inventory[t.id],1);
  assert.deepEqual(addIslandTools(w),w);
});
test('without the tool the order is refused once; with it in the bag the work is done',()=>{
  const w=make(),g=new Game(w.project,w.rules),tree=g.objectAt({x:10,y:6})!;
  g.orderPlacement('npc-1',tree,'cortavel');
  const first=missing(run(g,20));assert.equal(first.length,1);assert.deepEqual(first[0].items,[{item:'machado',count:1}]);
  assert.equal(g.sim.agentState('npc-1')!.inventory.madeira,undefined);
  g.exchangeItems('npc-1','inventory',{machado:1});g.orderPlacement('npc-1',tree,'cortavel');
  assert.equal(missing(run(g,200)).length,0);
  assert.equal(g.sim.agentState('npc-1')!.inventory.madeira,TREE_WOOD+STUMP_WOOD);
});
