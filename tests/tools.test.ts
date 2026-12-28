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
const beside=(g:Game,id:string,cell:{x:number;y:number})=>{const c=g.characters().find(c=>c.id===id)!;return Math.abs(c.x-cell.x)+Math.abs(c.y-cell.y)<=3;};
test('without the tool it walks to the task, waits there asking, and does it once the tool arrives',()=>{
  const w=make(),g=new Game(w.project,w.rules),tree=g.objectAt({x:10,y:6})!;
  g.orderPlacement('npc-1',tree,'cortavel');
  const first=missing(run(g,60));assert.equal(first.length,1);assert.deepEqual(first[0].items,[{item:'machado',count:1}]);
  const there=g.characters().find(c=>c.id==='npc-1')!;
  assert.ok(beside(g,'npc-1',{x:10,y:8}));assert.deepEqual(there.needs,[{item:'machado',count:1}]);assert.equal(there.look,'down');
  run(g,30);const still=g.characters().find(c=>c.id==='npc-1')!;assert.deepEqual([still.x,still.y],[there.x,there.y]);
  g.exchangeItems('npc-1','inventory',{machado:1});
  assert.equal(missing(run(g,200)).length,0);
  assert.equal(g.sim.agentState('npc-1')!.inventory.madeira,TREE_WOOD+STUMP_WOOD);
});
test('it gives up waiting only when very tired',()=>{
  const w=make();w.rules.attributes=[{id:'energy',max:1000,initial:700,perTick:0}];const g=new Game(w.project,w.rules),tree=g.objectAt({x:10,y:6})!;
  g.orderPlacement('npc-1',tree,'cortavel');
  const open=()=>g.sim.state().orders.some(o=>o.status==='active'||o.status==='queued');
  g.sim.changeAttribute('npc-1','energy',1000,false);run(g,150);assert.ok(open());
  g.sim.changeAttribute('npc-1','energy',50,false);run(g,60);assert.ok(!open());
});
