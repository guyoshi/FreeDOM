import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandWork} from '../examples/island/apply-work.ts';
import {addConstruction} from '../examples/island/apply-construction.ts';

const make=()=>{
  const w=newGame('blank','Ilha',20,14),m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');
  m.entities.forEach(e=>delete e.behavior);
  return addConstruction(addIslandWork(w));
};
const spot=(g:Game)=>{for(let y=3;y<10;y++)for(let x=3;x<15;x++)if(!g.buildProblem('armazem',{x,y}))return {x,y};throw Error('sem espaço');};

test('a builder waits without materials, builds once it has them and the warehouse survives a save',()=>{
  const w=make(),g=new Game(w.project,w.rules),site=g.placeBuilding('armazem',spot(g));
  assert.notEqual(g.buildProblem('armazem',g.buildSites()[0]),'');
  g.assignBuilder(site,'npc-1');
  for(let i=0;i<300;i++)g.tick();
  assert.deepEqual(g.buildSites()[0].missing,{madeira:10,pedra:6});
  assert.equal(g.buildSites()[0].progress,0);
  const agent=g.sim.agentState('npc-1')!;Object.assign(agent.inventory,{madeira:10,pedra:6});g.sim.setAgent('npc-1',agent);
  for(let i=0;i<1000&&!g.buildSites()[0].done;i++)g.tick();
  assert.ok(g.buildSites()[0].done);
  assert.equal(g.sim.agentState('npc-1')!.inventory.madeira,0);
  assert.ok(new Game(w.project,w.rules,g.save()).buildSites()[0].done);
});
test('installing construction twice changes nothing',()=>{const w=make();assert.deepEqual(addConstruction(w),w);});

test('the door stays free: nothing is built or planted there and it cannot be walled in',()=>{
  const w=make(),g=new Game(w.project,w.rules),at=spot(g);g.placeBuilding('armazem',at);
  const door={x:at.x+1,y:at.y+2};
  assert.equal(g.buildProblem('armazem',{x:door.x-1,y:door.y}),'Aqui é a porta de outra construção.');
  assert.ok(!g.preparationCells(door,door).length);
});
test('only the front row is solid; characters walk behind',()=>{
  const w=make(),g=new Game(w.project,w.rules),at=spot(g);g.placeBuilding('armazem',at);
  const here=(y:number)=>g.map.blocked.filter(p=>p.y===y&&p.x>=at.x&&p.x<at.x+3).length;
  assert.equal(here(at.y),0);assert.equal(here(at.y+1),3);
});
