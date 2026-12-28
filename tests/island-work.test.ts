import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {collisionOf} from '../packages/core/collision.ts';
import {addIslandWork} from '../examples/island/apply-work.ts';
const make=()=>{
  const w=newGame('blank','Ilha',20,14); const m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');
  m.materials[7*m.width+9]='ilha:areia';
  m.entities.forEach(e=>delete e.behavior);
  return addIslandWork(w);
};
function until(g:Game,condition:()=>boolean,max=250){for(let i=0;i<max&&!condition();i++)g.tick();assert.ok(condition(),'order completed');}
test('island work installation and mining personal rewards',()=>{
  const w=make(); assert.deepEqual(addIslandWork(w),w);
  const g=new Game(w.project,w.rules); const rocks=g.map.packProps!.filter(p=>p.pack==='trabalho-ilha');
  assert.equal(rocks.length,3);
  const common=rocks.find(p=>p.prop==='rocha-comum')!,rare=rocks.find(p=>p.prop==='rocha-rara')!;
  assert.ok(collisionOf(w.project,g.map,g.map.objects??[]).mask(common.x,common.y));
  for(const rock of [common,rare]){
    const id=g.objectAt(rock)!;assert.ok(id);assert.equal(g.actionsAt(id)[0].label,'Minerar');
    g.orderPlacement('npc-1',id,'mineravel');let fx=false,work=false;
    for(let i=0;i<250&&g.map.packProps!.some(p=>p.id===rock.id);i++){const events=g.tick();fx||=events.some(e=>e.type==='items.collected');work||=g.characters().some(a=>a.workVisual?.motion==='strike');}
    assert.ok(!g.map.packProps!.some(p=>p.id===rock.id));assert.ok(fx);assert.ok(work);
  }
  assert.equal(g.sim.agentState('npc-1')!.inventory.pedra,20);
  assert.equal(g.sim.agentState('npc-1')!.inventory['cristal-azul'],1);
  assert.equal(g.store!.inventory.pedra,undefined);
});
test('grass-only drag, seed costs, two batch watering cycles, save and both harvest methods',()=>{
  const w=make(),g=new Game(w.project,w.rules),a={x:8,y:6},b={x:9,y:7},sand={x:9,y:7};
  const cells=g.preparationCells(a,b);assert.equal(cells.length,3);
  assert.throws(()=>g.placeItem('semente-morango',{x:12,y:9}),/Prepare/);
  assert.equal(g.prepareArea('npc-1',a,b),3);
  until(g,()=>g.map.packProps!.filter(p=>p.prop==='solo-preparado').length===3);
  assert.throws(()=>g.placeItem('semente-morango',sand),/Prepare/);
  const ids=cells.map(c=>g.placeItem('semente-morango',c));
  assert.equal(g.store!.inventory['semente-morango'],7);
  assert.equal(g.batchTargets(ids[0]).length,3);
  assert.equal(g.orderBatch('npc-1',g.batchTargets(ids[0])),3);
  until(g,()=>ids.every(id=>g.placementStatus(id)||g.map.packProps!.some(p=>p.id===id&&p.prop==='morangueiro-jovem')));
  const resumed=new Game(w.project,w.rules,g.save());
  until(resumed,()=>resumed.map.packProps!.filter(p=>p.prop==='morangueiro-jovem').length===3);
  assert.equal(resumed.orderBatch('npc-1',resumed.batchTargets(ids[0])),3);
  until(resumed,()=>resumed.map.packProps!.filter(p=>p.prop==='morangueiro-maduro').length===3);
  for(const c of cells)assert.equal(collisionOf(w.project,resumed.map,resumed.map.objects??[]).mask(c.x,c.y),0);
  assert.ok(resumed.playerCollect(cells[0]));assert.equal(resumed.store!.inventory.morango,3);
  assert.equal(resumed.playerCollect(cells[0]),false);
  resumed.orderPlacement('npc-1',ids[1],'colher');
  until(resumed,()=>resumed.sim.agentState('npc-1')!.inventory.morango===3);
  assert.equal(resumed.store!.inventory.morango,3);
  assert.equal(resumed.map.packProps!.filter(p=>p.prop==='solo-preparado').length,2);
});
