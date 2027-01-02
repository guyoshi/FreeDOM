import test from 'node:test';
import assert from 'node:assert/strict';
import {fogGrid,fogFronts,fogCameraTop,fogCanopySplit,inFog,fogSchema} from '../packages/core/fog.ts';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';

const area=(points:{x:number;y:number}[])=>({id:'a',area:points,joined:1,warn:'w',reveal:'r'});

test('the front of a column is the first open row under the fog from the top',()=>{
  // Fog over the west half down to row 3, and over the east half down to row 1.
  const grid=fogGrid(area([{x:0,y:0},{x:4,y:0},{x:4,y:1},{x:2,y:1},{x:2,y:3},{x:0,y:3}]),4,5);
  assert.equal(inFog(grid,0,2),true);assert.equal(inFog(grid,3,2),false);
  assert.deepEqual(fogFronts([grid],4,5),[3,3,1,1]);
  assert.deepEqual(fogFronts([],4,5),[0,0,0,0]);
});

test('the camera stops at the fog front of every column on screen, not only the middle one',()=>{
  // An open area in the west beside a closed one in the east: looking north from the open
  // side, the closed side in sight still holds the top edge of the camera back.
  const fronts=[0,0,0,80,85,85];
  assert.equal(fogCameraTop(fronts,1,4),75);
  assert.equal(fogCameraTop(fronts,0,2),-5);
  assert.equal(fogCameraTop(fronts,5,2),80);
});

test('only a tree right at the fog edge, rooted in the open with its canopy reaching in, splits',()=>{
  const fronts=[0,80,80,80];
  // Rooted on the first open row, canopy reaching north into the fog: split at the front.
  assert.equal(fogCanopySplit(fronts,1,80,77.5),80);
  assert.equal(fogCanopySplit(fronts,2,81,78),80);
  // Rooted inside the fog, farther south, too short to reach it, or no fog in the column.
  assert.equal(fogCanopySplit(fronts,1,79,76),undefined);
  assert.equal(fogCanopySplit(fronts,1,83,79),undefined);
  assert.equal(fogCanopySplit(fronts,1,80,80.5),undefined);
  assert.equal(fogCanopySplit(fronts,0,80,77),undefined);
});

// Restored 02/01/2027: these five were lost on 29/12/2026 when this file was
// replaced whole by the three tests above (d7be4e2). Adapted to today's API
// (g.areaCells no longer exists; foggy() says the same thing).
const box=(x:number,y:number,w:number,h:number)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const makeFog=()=>{const w=newGame('blank','Névoa',20,14);w.project.settings={...w.project.settings,fog:fogSchema.parse([
  {id:'norte',area:box(0,0,20,4),joined:1,warn:'Fechado.',reveal:'Abriu!'},{id:'leste',area:box(16,4,4,10),joined:2}])} as typeof w.project.settings;return w;};

test('an outline of any shape closes the cells whose centre is inside it',()=>{
  const [fog]=fogSchema.parse([{id:'a',area:[{x:0,y:0},{x:4,y:0},{x:0,y:4}]}]),grid=fogGrid(fog,6,6);
  assert.deepEqual([0,1,2,3,4].map(x=>inFog(grid,x,1)),[true,true,false,false,false]);
  assert.equal(inFog(grid,-1,0),false);assert.equal(inFog(grid,0,5),false);
  assert.throws(()=>fogSchema.parse([fog,fog]),/id próprio/);
});

test('each closed area is solid ground, and opens for good on its own',()=>{
  const w=makeFog(),g=new Game(w.project,w.rules);
  assert.equal(g.canWalk({x:5,y:2}),false);assert.equal(g.canWalk({x:18,y:8}),false);assert.equal(g.canWalk({x:5,y:12}),true);
  assert.deepEqual([2,3,4,5].filter(y=>!g.foggy(5,y)),[4,5]);
  const save=g.save();save.fog={revealed:['norte']};
  const open=new Game(w.project,w.rules,save);
  assert.deepEqual(open.fogClosed().map(f=>f.id),['leste']);assert.equal(open.takeFogReveal(),undefined);
  assert.equal(open.canWalk({x:5,y:2}),true);assert.equal(open.canWalk({x:18,y:8}),false);
});

test('coming near is remarked on once for each area',()=>{
  const w=makeFog(),g=new Game(w.project,w.rules),[norte]=g.fogClosed(),who=g.characters()[0]!.id;
  assert.equal(g.warnFog(norte,who)?.text,'Fechado.');assert.equal(g.warnFog(norte,who),undefined);
  assert.equal(new Game(w.project,w.rules,g.save()).fogWarned(norte),true);
});

test('cells already blocked in the map may lie under the fog',()=>{
  const w=makeFog();w.project.scene.blocked=[{x:3,y:1},{x:4,y:10}];
  assert.doesNotThrow(()=>new Game(w.project,w.rules));
});

test('no collision exception opens a way into the fog',()=>{
  const w=makeFog();w.project.scene.masks=[{x:10,y:2,mask:0}];
  assert.equal(new Game(w.project,w.rules).canWalk({x:10,y:2}),false);
});
