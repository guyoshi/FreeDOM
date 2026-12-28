import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandCultivation,GROWTH_TICKS} from '../examples/island/apply-cultivation.ts';
const make=()=>{
  const w=newGame('blank','Ilha',20,14);w.project.scene.entities.forEach(e=>delete e.behavior);
  return addIslandCultivation(w);
};
test('cultivation setup is idempotent and preserves the map',()=>{
  const w=make();assert.deepEqual(addIslandCultivation(w),w);
  assert.deepEqual(w.project.economy!.inventory.start,{'semente-macieira':1,'semente-pinheiro':1,'semente-coqueiro':1});
});
test('place one seed, reject invalid cells and run one NPC watering order and automatic second growth with stored growth',()=>{
  const w=make(),g=new Game(w.project,w.rules);
  const cell={x:7,y:6},id=g.placeItem('semente-macieira',cell);
  assert.equal(g.store!.inventory['semente-macieira'],undefined);
  assert.equal(g.map.packProps?.find(p=>p.id===id)?.prop,'semente-macieira');
  assert.throws(()=>g.placeItem('semente-pinheiro',cell),/chão livre/);
  assert.throws(()=>g.placeItem('semente-pinheiro',{x:-1,y:0}),/dentro/);
  assert.equal(g.store!.inventory['semente-pinheiro'],1);
  assert.deepEqual(g.placementActions(id).map(a=>a.id),['regar','remover']);
  g.orderPlacement('npc-1',id,'regar');
  assert.throws(()=>g.orderPlacement('npc-2',id,'regar'),/Já existe/);
  let visual=false;
  for(let i=0;i<100&&!g.placementStatus(id);i++){g.tick();visual||=g.characters().some(c=>!!c.workVisual);}
  assert.ok(visual,'NPC plays work sprite while doing the order');
  assert.equal(g.placementStatus(id),'Crescendo…');
  assert.throws(()=>g.orderPlacement('npc-1',id,'regar'),/disponível/);
  assert.equal(g.map.packProps?.find(p=>p.id===id)?.prop,'semente-macieira');
  const save=g.save(),resumed=new Game(w.project,w.rules,save);
  assert.equal(resumed.placementStatus(id),'Crescendo…');
  for(let i=0;i<GROWTH_TICKS;i++)resumed.tick();
  assert.equal(resumed.map.packProps?.find(p=>p.id===id)?.prop,'jovem-macieira');
  assert.equal(resumed.placementStatus(id),'Crescendo…');
  assert.deepEqual(resumed.placementActions(id).map(a=>a.id),['remover']);
  assert.throws(()=>resumed.orderPlacement('npc-1',id,'regar'),/disponível/);
  for(let i=0;i<GROWTH_TICKS;i++)resumed.tick();
  assert.equal(resumed.map.packProps?.find(p=>p.id===id)?.prop,'macieira');
  assert.equal(resumed.placementActions(id).length,0);
  assert.equal(new Game(w.project,w.rules,resumed.save()).map.packProps?.find(p=>p.id===id)?.prop,'macieira');
});
test('removing a seed is a queued NPC action, does not remove another seed or refund stock',()=>{
  const w=make(),g=new Game(w.project,w.rules),id=g.placeItem('semente-pinheiro',{x:8,y:6});
  const other=g.placeItem('semente-coqueiro',{x:9,y:6});
  g.orderPlacement('npc-1',id,'remover');
  for(let i=0;i<100&&g.map.packProps?.some(p=>p.id===id);i++)g.tick();
  assert.ok(!g.map.packProps?.some(p=>p.id===id));
  assert.ok(g.map.packProps?.some(p=>p.id===other));
  assert.equal(g.store!.inventory['semente-pinheiro'],undefined);
});
