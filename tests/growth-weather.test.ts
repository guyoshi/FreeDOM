import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandWork} from '../examples/island/apply-work.ts';
import {GROWTH_TICKS} from '../examples/island/apply-cultivation.ts';
const make=(weather:'clear'|'rain'|'storm',covered=false)=>{
  const w=newGame('blank','Ilha',20,14),m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');m.entities.forEach(e=>delete e.behavior);m.weatherExposed=!covered;
  const chances={rain:weather==='rain'?100:0,storm:weather==='storm'?100:0};w.project.settings!.sky={dayNight:true,weather:{periodHours:3,day:chances,night:chances}};
  return addIslandWork(w);
};
function until(g:Game,condition:()=>boolean,max=250){for(let i=0;i<max&&!condition();i++)g.tick();assert.ok(condition());}
test('rain and storm replace tree watering, cancel redundant orders, and preserve timer on save',()=>{
  for(const weather of ['rain','storm'] as const){
    const w=make(weather),g=new Game(w.project,w.rules),id=g.placeItem('semente-macieira',{x:7,y:6});
    g.orderPlacement('npc-1',id,'regar');g.tick();assert.equal(g.placementStatus(id),'Crescendo…');
    assert.ok(g.sim.state().orders.some(o=>o.input.kind==='interact'&&o.input.objectId===id&&o.status==='cancelled'));
    const r=new Game(w.project,w.rules,g.save());until(r,()=>r.map.packProps!.some(p=>p.id===id&&p.prop==='jovem-macieira'));
    assert.equal(r.placementStatus(id),'Crescendo…');assert.ok(!r.placementActions(id).some(a=>a.id==='regar'));
    until(r,()=>r.map.packProps!.some(p=>p.id===id&&p.prop==='macieira'));
  }
});
test('dry seed or covered map stays unwatered; old saves of young trees continue automatically',()=>{
  for(const [weather,covered] of [['clear',false],['rain',true]] as const){
    const w=make(weather,covered),g=new Game(w.project,w.rules),id=g.placeItem('semente-pinheiro',{x:7,y:6});
    for(let i=0;i<GROWTH_TICKS*2;i++)g.tick();assert.equal(g.placementStatus(id),undefined);
    assert.equal(g.map.packProps!.find(p=>p.id===id)?.prop,'semente-pinheiro');
    const saved=g.save();saved.placements!.find(p=>p.id===id)!.stage=1;const r=new Game(w.project,w.rules,saved);
    until(r,()=>r.map.packProps!.some(p=>p.id===id&&p.prop==='pinheiro'));
  }
});
test('rain waters both stages of strawberries, does not prepare soil or collect crops',()=>{
  const w=make('rain'),g=new Game(w.project,w.rules),at={x:8,y:6};
  g.prepareArea('npc-1',at,at);until(g,()=>!!g.emptyPlot(at));
  const id=g.placeItem('semente-morango',at);g.tick();assert.equal(g.placementStatus(id),'Crescendo…');
  assert.equal(g.batchTargets(id).length,0);until(g,()=>g.map.packProps!.some(p=>p.id===id&&p.prop==='morangueiro-maduro'));
  assert.ok(g.playerCollect(at));assert.equal(g.store!.inventory.morango,3);
});
