import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandWoodcutting} from '../examples/island/apply-woodcutting.ts';
import {addIslandTools} from '../examples/island/apply-tools.ts';
import {addIslandCooking} from '../examples/island/apply-cooking.ts';
const make=(burn=0)=>{
  let w=newGame('blank','Ilha',20,14);const m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');m.entities.forEach(e=>delete e.behavior);
  w=addIslandCooking(addIslandTools(addIslandWoodcutting(w)));
  const recipe=w.rules.objectTypes.find(t=>t.id==='campfire')!.interactions.find(i=>i.id==='receita-torta-de-maca')!;
  recipe.burn=burn;
  if(!w.rules.attributes.some(a=>a.id==='food'))w.rules.attributes.push({id:'food',max:1000,initial:500,perTick:-6});
  const g=new Game(w.project,w.rules),fire=g.placeItem('fogueira',{x:10,y:8});
  return {w,g,fire};
};
const run=(g:Game,n:number)=>{const all=[];for(let i=0;i<n;i++)all.push(...g.tick());return all;};
const bag=(g:Game)=>g.sim.agentState('npc-1')!.inventory;
const give=(g:Game)=>g.exchangeItems('npc-1','inventory',{maca:1,wheat:1,berry:1});
test('without ingredients it waits beside the fire and asks; with them in the bag it cooks',()=>{
  const {g,fire}=make();
  g.orderPlacement('npc-1',fire,'receita-torta-de-maca');
  const asked=run(g,60).filter(e=>e.type==='items.missing');
  assert.equal(asked.length,1);
  assert.deepEqual(g.characters().find(c=>c.id==='npc-1')!.needs?.map(n=>n.item),['maca','wheat','berry']);
  give(g);run(g,60);
  assert.equal(bag(g)['torta-de-maca'],1);
  assert.equal(bag(g).maca??0,0);
  assert.equal(g.sim.agentState('npc-1')!.skills.cooking,1);
});
test('the warehouse is not used by recipes yet',()=>{
  const {g,fire}=make();
  g.store!.warehouse.maca=9;g.store!.warehouse.wheat=9;g.store!.warehouse.berry=9;
  g.orderPlacement('npc-1',fire,'receita-torta-de-maca');run(g,60);
  assert.equal(bag(g)['torta-de-maca'],undefined);assert.equal(g.store!.warehouse.maca,9);
});
test('a beginner can burn the dish',()=>{
  const {g,fire}=make(100);give(g);
  g.orderPlacement('npc-1',fire,'receita-torta-de-maca');
  assert.ok(run(g,80).some(e=>e.type==='cook.burnt'));
  assert.equal(bag(g)['comida-queimada'],1);assert.equal(bag(g)['torta-de-maca'],undefined);
});
test('installing twice changes nothing',()=>{const {w}=make();assert.deepEqual(addIslandCooking(w),w);});
test('eating takes the food from the bag, holds the character and then feeds it',()=>{
  const {g}=make();g.exchangeItems('npc-1','inventory',{maca:2});
  run(g,40);
  const food=()=>g.sim.agentState('npc-1')!.attributes.food,before=food();
  g.eat('npc-1','maca');
  assert.equal(bag(g).maca,1);assert.equal(g.characters().find(c=>c.id==='npc-1')!.eating?.item,'maca');
  assert.throws(()=>g.eat('npc-1','maca'),/comendo/);
  run(g,8);
  assert.ok(food()>before);assert.equal(g.sim.agentState('npc-1')!.eating,undefined);
  g.exchangeItems('npc-1','inventory',{machado:1});
  assert.throws(()=>g.eat('npc-1','machado'),/comida/);
});
test('duplicate items are merged, also in a saved game',()=>{
  const {w}=make(),ids=w.project.economy!.items.map(i=>i.id);
  assert.ok(!['wood','stone','fish'].some(id=>ids.includes(id)));
  const save=new Game(w.project,w.rules).save();save.store!.warehouse.wood=4;
  const loaded=new Game(w.project,w.rules,save);
  assert.equal(loaded.store!.warehouse.wood,undefined);
});
