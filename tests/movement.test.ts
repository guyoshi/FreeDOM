import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,gameTemplates} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {editMap} from '../packages/core/scene-editor.ts';
import {findPath} from '../packages/core/pathfinding.ts';
import {collisionOf} from '../packages/core/collision.ts';
import {footBox,canStand} from '../packages/core/movement.ts';
import {parsePack,propBounds} from '../packages/core/tileset-pack.ts';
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
    assert.equal((w.recipes[0].steps[0] as {action?:string}).action,'dialogue.choose');
    assert.equal(g.sim.state().orders.length,0,'behaviour creates no orders');
  }
});
test('follow reaches the player and the behaviour is editable by command',()=>{
  const w=open();w.project=editMap(w.project,w.project.scene.id,[{type:'entity.place',id:'pet',name:'Pet',x:12,y:9},{type:'entity.behavior',id:'pet',behavior:{type:'follow'}}]);
  const g=new Game(w.project,w.rules);for(let i=0;i<60;i++)g.tick();
  const pet=g.characters().find(c=>c.id==='pet')!,me=g.position;
  assert.ok(Math.max(Math.abs(pet.x-me.x),Math.abs(pet.y-me.y))<=1);
});

test('base collision allows overlapping crowns but not feet crossing trunks',()=>{
  const w=open(),map=w.project.scene;
  w.project.packs=[parsePack({
    format:'freedom-tileset',version:1,id:'ilha',name:'Ilha',tileSize:48,
    character:{width:32,height:48},images:[{id:'props',src:'props.png',columns:8,rows:8}],
    props:[{id:'arvore',name:'Árvore',image:'props',x:0,y:0,w:2,h:3,footprint:{w:1,h:1},collision:'base'}]
  })];
  map.packProps=[{id:'tree',pack:'ilha',prop:'arvore',x:5,y:5}];
  const c=collisionOf(w.project),def=w.project.packs[0].props[0],bounds=propBounds(def,5,5);
  assert.equal(bounds.left+def.w/2,5.5,'trunk centre agrees with footprint');
  assert.equal(bounds.bottom,6);
  assert.equal(c.mask(5,5),0xff00);
  assert.ok(c.boxFree(...footBox({x:5.5,y:5.5})));
  assert.ok(!c.boxFree(...footBox({x:5.5,y:5.8})));
  assert.ok(c.canStep({x:5,y:4},{x:5,y:5}));
  assert.ok(!c.canStep({x:5,y:6},{x:5,y:5}));
  assert.ok(!c.canStep({x:5,y:5},{x:5,y:6}));
  for(const [x,y,dx,dy] of [[5,3,0,1],[5,7,0,-1],[3,5,1,0],[7,5,-1,0]]){
    Object.assign(map.entities[0],{x,y});
    const g=new Game(w.project,w.rules);run(g,dx,dy,100);
    const foot={x:g.precise.x+.5,y:g.precise.y+.5};
    assert.ok(c.boxFree(...footBox(foot)),'no foot inside trunk');
    if(dy===1){assert.equal(g.position.y,5);assert.ok(foot.y>=5.3&&foot.y<=5.5+1e-8);}
    if(dy===-1)assert.ok(foot.y>=6.18-1e-8&&foot.y<6.4);
    if(dx)assert.ok(foot.y<=5.5+1e-8,'can walk laterally behind trunk');
    const restored=new Game(w.project,w.rules,g.save());
    assert.deepEqual(restored.precise,g.precise,'preserves precise feet when saving');
  }
  Object.assign(map.entities[0],{x:3,y:3});
  map.entities.push({id:'npc',name:'NPC',x:5,y:6});
  const g=new Game(w.project,w.rules);
  assert.equal(g.stepActor('npc',{x:5,y:5}),false);
  assert.ok(canStand(c,{x:10.5,y:6.1},{x:10.5,y:5.9},[{x:10,y:5}]),'upper bodies may overlap');
  assert.ok(!canStand(c,{x:10.5,y:5.9},{x:10.5,y:5.56},[{x:10,y:5}]),'feet may not overlap');
});
