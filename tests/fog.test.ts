import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {fogGrid,fogSchema,inFog} from '../packages/core/fog.ts';

const box=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const make=()=>{const w=newGame('blank','Névoa',20,14);w.project.settings={...w.project.settings,fog:fogSchema.parse([
  {id:'norte',area:box(0,0,20,4),joined:1,warn:'Fechado.',reveal:'Abriu!'},{id:'leste',area:box(16,4,4,10),joined:2}])};return w;};
test('an outline of any shape closes the cells whose centre is inside it',()=>{
  const [fog]=fogSchema.parse([{id:'a',area:[{x:0,y:0},{x:4,y:0},{x:0,y:4}]}]),grid=fogGrid(fog,6,6);
  assert.deepEqual([0,1,2,3,4].map(x=>inFog(grid,x,1)),[true,true,false,false,false]);
  assert.equal(inFog(grid,-1,0),false);assert.equal(inFog(grid,0,5),false);
  assert.throws(()=>fogSchema.parse([fog,fog]),/id próprio/);
});
test('each closed area is solid ground, and opens for good on its own',()=>{
  const w=make(),g=new Game(w.project,w.rules);
  assert.equal(g.canWalk({x:5,y:2}),false);assert.equal(g.canWalk({x:18,y:8}),false);assert.equal(g.canWalk({x:5,y:12}),true);
  assert.deepEqual(g.areaCells({x:5,y:2},{x:5,y:5}).map(p=>p.y),[4,5]);
  const save=g.save();save.fog={revealed:['norte']};
  const open=new Game(w.project,w.rules,save);
  assert.deepEqual(open.fogClosed().map(f=>f.id),['leste']);assert.equal(open.takeFogReveal(),undefined);
  assert.equal(open.canWalk({x:5,y:2}),true);assert.equal(open.canWalk({x:18,y:8}),false);
});
test('coming near is remarked on once for each area',()=>{
  const w=make(),g=new Game(w.project,w.rules),[norte]=g.fogClosed(),who=g.characters()[0]!.id;
  assert.equal(g.warnFog(norte,who)?.text,'Fechado.');assert.equal(g.warnFog(norte,who),undefined);
  assert.equal(new Game(w.project,w.rules,g.save()).fogWarned(norte),true);
});
test('cells already blocked in the map may lie under the fog',()=>{
  const w=make();w.project.scene.blocked=[{x:3,y:1},{x:4,y:10}];
  assert.doesNotThrow(()=>new Game(w.project,w.rules));
});
test('no collision exception opens a way into the fog',()=>{
  const w=make();w.project.scene.masks=[{x:10,y:2,mask:0}];
  assert.equal(new Game(w.project,w.rules).canWalk({x:10,y:2}),false);
});
