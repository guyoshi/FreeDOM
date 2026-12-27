import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,gameTemplates} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {editMap} from '../packages/core/scene-editor.ts';
import {findPath} from '../packages/core/pathfinding.ts';
const open=()=>{const w=newGame('blank','M',20,14);w.project.scene.entities=w.project.scene.entities.filter(e=>e.id==='player');return w;};
const run=(g:Game,x:number,y:number,n:number)=>{for(let i=0;i<n;i++)g.walk(x,y,1/60);};
test('the player moves smoothly in eight directions and stops at walls',()=>{
  const w=open(),g=new Game(w.project,w.rules),start=g.precise;
  g.walk(1,1,1/60);assert.ok(g.precise.x>start.x&&g.precise.x<start.x+.2,'a fraction of a tile');
  assert.ok(Math.abs((g.precise.x-start.x)-(g.precise.y-start.y))<1e-9,'diagonal');
  run(g,-1,0,600);assert.ok(g.precise.x>=-.5&&g.precise.x<0,'stopped by the map edge');assert.equal(g.position.x,0);
});
test('a wall blocks one axis and lets the other slide',()=>{
  const w=open();w.project.scene.blocked.push({x:4,y:3},{x:4,y:4});
  const g=new Game(w.project,w.rules);run(g,1,.4,12);
  assert.equal(g.position.x,3);assert.ok(g.precise.y>3.1,'slid down the wall');
});
test('diagonal paths never cut a corner',()=>{
  const path=findPath({x:0,y:0},p=>p.x===1&&p.y===1,3,3,new Set(['1,0']),undefined,true)!;
  assert.equal(path.length,2);
});
test('every new game has characters that move, talk and ask on their own',()=>{
  for(const t of gameTemplates){
    const w=newGame(t.id,'Jogo'),g=new Game(w.project,w.rules),at=()=>Object.fromEntries(g.characters().map(c=>[c.id,c.x+','+c.y]));
    const before=at(),seen={'npc-1':false,'npc-2':false};
    for(let i=0;i<120;i++){g.tick();const now=at();for(const id of ['npc-1','npc-2'] as const)if(now[id]!==before[id])seen[id]=true;}
    assert.deepEqual(seen,{'npc-1':true,'npc-2':true},t.id);
    assert.equal(w.recipes[0].steps[0].action,'dialogue.choose');
    assert.equal(g.sim.state().orders.length,0,'behaviour creates no orders');
  }
});
test('follow reaches the player and the behaviour is editable by command',()=>{
  const w=open();w.project=editMap(w.project,w.project.scene.id,[{type:'entity.place',id:'pet',name:'Pet',x:12,y:9},{type:'entity.behavior',id:'pet',behavior:{type:'follow'}}]);
  const g=new Game(w.project,w.rules);for(let i=0;i<60;i++)g.tick();
  const pet=g.characters().find(c=>c.id==='pet')!,me=g.position;
  assert.ok(Math.max(Math.abs(pet.x-me.x),Math.abs(pet.y-me.y))<=1);
});
