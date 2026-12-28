import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {collisionOf} from '../packages/core/collision.ts';
import {addIslandWoodcutting,TREE_WOOD,STUMP_WOOD} from '../examples/island/apply-woodcutting.ts';
import {GROWTH_TICKS} from '../examples/island/apply-cultivation.ts';
const make=()=>{
  const w=newGame('blank','Ilha',20,14),m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');m.entities.forEach(e=>delete e.behavior);
  m.packProps=[{id:'tree-test',pack:'ilha',prop:'arvore',x:10,y:8},{id:'stump-test',pack:'ilha',prop:'toco',x:15,y:9}];
  return addIslandWoodcutting(w);
};
function until(g:Game,condition:()=>boolean,max=300){for(let i=0;i<max&&!condition();i++)g.tick();assert.ok(condition(),'order completed');}
test('cutting the tree drops wood, transitions to stump, keeps automatic order across save and clears collision',()=>{
  const w=make();assert.deepEqual(addIslandWoodcutting(w),w);
  const g=new Game(w.project,w.rules),id=g.objectAt({x:10,y:6})!;assert.equal(id,'tag-p-tree-test');assert.equal(g.actionsAt(id)[0].label,'Cortar');
  g.orderPlacement('npc-1',id,'cortavel');assert.throws(()=>g.orderPlacement('npc-2',id,'cortavel'),/Já existe/);
  // An older queued move must not jump in front of the continuation.
  g.sim.order({kind:'move',agentId:'npc-1',x:17,y:11,priority:100});
  let fall=false,wear=false,loot=false;
  for(let i=0;i<150&&!fall;i++){const ev=g.tick();fall||=ev.some(e=>e.type==='prop.transition'&&e.source.id==='tree-test');loot||=ev.some(e=>e.type==='items.collected');wear||=g.characters().some(x=>x.workVisual?.reaction==='shake');}
  assert.ok(fall&&wear&&loot);assert.equal(g.sim.agentState('npc-1')!.inventory.madeira,TREE_WOOD);assert.equal(g.store!.inventory.madeira,undefined);
  assert.ok(!g.map.packProps!.some(x=>x.id==='tree-test'));const stump=g.map.packProps!.find(x=>x.prop==='toco-cortado')!;assert.ok(stump);assert.ok(collisionOf(w.project,g.map,g.map.objects??[]).mask(stump.x,stump.y));
  const resumed=new Game(w.project,w.rules,g.save());assert.ok(resumed.map.packProps!.some(x=>x.id===stump.id));
  assert.throws(()=>resumed.orderPlacement('npc-2','tag-p-'+stump.id,'cortavel'),/Já existe/);
  until(resumed,()=>resumed.sim.agentState('npc-1')!.inventory.madeira===TREE_WOOD+STUMP_WOOD);
  assert.ok(!resumed.map.packProps!.some(x=>x.id===stump.id));assert.equal(collisionOf(w.project,resumed.map,resumed.map.objects??[]).mask(stump.x,stump.y),0);
  assert.ok(resumed.sim.state().orders.some(o=>o.input.kind==='move'&&o.status==='queued'));
  const savedAgain=new Game(w.project,w.rules,resumed.save());assert.ok(!savedAgain.map.packProps!.some(x=>x.id===stump.id||x.id==='tree-test'));
  for(let i=0;i<30;i++)savedAgain.tick();assert.equal(savedAgain.sim.agentState('npc-1')!.inventory.madeira,TREE_WOOD+STUMP_WOOD);
});
test('existing stump gives only its smaller reward; a grown tree can be cut too',()=>{
  const w=make(),g=new Game(w.project,w.rules);
  const stump=g.objectAt({x:15,y:9})!;assert.equal(g.actionsAt(stump)[0].label,'Cortar toco');
  g.sim.order({kind:'interact',agentId:'npc-1',objectId:stump,interaction:'cortavel',repeat:3});until(g,()=>g.sim.agentState('npc-1')!.inventory.madeira===STUMP_WOOD);
  const at={x:7,y:8},seed=g.placeItem('semente-macieira',at);
  for(const stage of ['jovem-macieira','macieira']){
    g.orderPlacement('npc-1',seed,'regar');until(g,()=>g.map.packProps!.some(p=>p.id===seed&&p.prop===stage),GROWTH_TICKS+100);
  }
  assert.equal(g.objectAt(at),'tag-p-'+seed);g.orderPlacement('npc-1','tag-p-'+seed,'cortavel');
  until(g,()=>g.sim.agentState('npc-1')!.inventory.madeira===TREE_WOOD+STUMP_WOOD*2);
  assert.ok(!g.map.packProps!.some(p=>p.id===seed||p.prop==='toco-cortado'));assert.ok(!g.save().placements?.some(p=>p.id===seed));
});
