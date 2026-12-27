import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {World} from '../packages/core/world.ts';
import {Random} from '../packages/core/random.ts';
import {validateProject} from '../packages/core/model.ts';
const sample=()=>JSON.parse(readFileSync(new URL('../examples/island/project.json',import.meta.url),'utf8'));
test('valid project and isolated snapshots',()=>{const p=sample();validateProject(p);const w=new World(p);p.scene.entities[0].x=0;const s=w.snapshot();s.entities[0].x=0;assert.equal(w.snapshot().entities[0].x,4);});
test('move and serialized event',()=>{const w=new World(sample());assert.deepEqual(w.step([{type:'move',entityId:'resident-a',to:{x:4,y:5}}]),[{type:'entity.moved',entityId:'resident-a',from:{x:4,y:4},to:{x:4,y:5},tick:1}]);});
test('blocks tree cells and disallows teleport',()=>{const p=sample();p.scene.entities[0].x=6;p.scene.entities[0].y=3;const w=new World(p);assert.deepEqual(w.step([{type:'move',entityId:'resident-a',to:{x:7,y:3}}]),[]);assert.deepEqual(w.step([{type:'move',entityId:'resident-a',to:{x:4,y:3}}]),[]);assert.equal(w.snapshot().entities[0].x,6);});
test('save round trip, rejects incompatible save',()=>{const w=new World(sample());w.step([{type:'move',entityId:'resident-a',to:{x:4,y:5}}]);const s=JSON.parse(JSON.stringify(w.snapshot()));assert.deepEqual(new World(sample(),s).snapshot(),s);s.projectId='wrong';assert.throws(()=>new World(sample(),s));});
test('invalid batch leaves previous state intact',()=>{const w=new World(sample());const s=w.snapshot();assert.throws(()=>w.step([{type:'move',entityId:'resident-a',to:{x:4,y:5}},{type:'move',entityId:'bad',to:{x:3,y:3}}]));assert.deepEqual(w.snapshot(),s);});
test('duplicate entities are invalid',()=>{const p=sample();p.scene.entities.push(p.scene.entities[0]);assert.throws(()=>validateProject(p));});
test('seeded channels independent and reproducible',()=>{const a=new Random(42,'world'),b=new Random(42,'world'),c=new Random(42,'loot');const seq=(r:Random)=>Array.from({length:5},()=>r.nextUint32());const x=seq(a);assert.deepEqual(x,seq(b));assert.notDeepEqual(x,seq(c));});

import {actionCatalogue,EventRunner,validateRecipe} from '../packages/core/events.ts';
import type {EventPort} from '../packages/core/events.ts';
test('portable RNG golden vector',()=>{const r=new Random(42,'world');assert.deepEqual(Array.from({length:5},()=>r.nextUint32()),[413398273,2793350656,358608063,4056376251,2880545027]);});
test('event catalog validates and executes shared actions in order',async()=>{
  const recipe=JSON.parse(readFileSync(new URL('../examples/island/welcome-event.json',import.meta.url),'utf8'));
  const calls:string[]=[];
  const port:EventPort={showDialogue:async(s)=>{calls.push(s);},focusCamera:async(id)=>{calls.push(id);},resetCamera:async()=>{calls.push('reset');},wait:async()=>{calls.push('wait');}};
  await new EventRunner().run(recipe,port,['resident-a','resident-b']);
  assert.deepEqual(calls,['resident-a','Lina','resident-b','Noah','reset']);
  assert.equal(new Set(actionCatalogue().map(a=>a.id)).size,29);
  assert.throws(()=>validateRecipe({id:'invalid',steps:[{action:'custom.script'}]}));
  assert.throws(()=>validateRecipe(recipe,['resident-a']));
});
test('event validation is atomic and runner unlocks after error',async()=>{
 const runner=new EventRunner();let calls=0;
 const port:EventPort={showDialogue:async()=>{calls++;throw Error('failed');},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{}};
 await assert.rejects(runner.run({id:'x',steps:[{action:'dialogue.show',speaker:'a',text:'b'},{action:'not-registered'}]},port));
 assert.equal(calls,0);
 await assert.rejects(runner.run({id:'x',steps:[{action:'dialogue.show',speaker:'a',text:'b'}]},port));
 assert.equal(runner.active,false);
});
test('Zod rejects typos and bounds before running',()=>{
  const p=sample();p.scene.tileSize='48';assert.throws(()=>validateProject(p));
  assert.throws(()=>validateRecipe({id:'bad',steps:[{action:'camera.shake',durationMs:200,intensity:1}]}));
  assert.throws(()=>validateRecipe({id:'bad',steps:[{action:'camera.focus',entityId:'resident-a',zoom:2,durationMs:200,zoon:3}]}));
});
test('catalogue publishes machine-readable schemas from the same validator',()=>{
  const x=actionCatalogue().find(a=>a.id==='particles.burst')!;assert.equal(x.schema.type,'object');assert.ok(x.schema.properties);
});
test('unsupported adapters fail before any side effects',async()=>{
  let calls=0;
  const p:EventPort={showDialogue:async()=>{calls++;},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{}};
  await assert.rejects(new EventRunner().run({id:'x',steps:[{action:'dialogue.show',speaker:'a',text:'b'},{action:'camera.shake',durationMs:300,intensity:.01}]},p));
  assert.equal(calls,0);
});
import {ResourceLeases} from '../packages/core/resources.ts';
test('resource leases share assets and dispose only after final owner',()=>{
  let loaded=0,disposed=0;
  const r=new ResourceLeases(()=>({n:++loaded}),()=>{disposed++;});
  const a=r.acquire('sheet'),b=r.acquire('sheet');assert.equal(a.value,b.value);assert.equal(loaded,1);
  a.release();a.release();assert.equal(disposed,0);assert.deepEqual(r.snapshot(),[{key:'sheet',owners:1}]);
  b.release();assert.equal(disposed,1);assert.deepEqual(r.snapshot(),[]);
});
