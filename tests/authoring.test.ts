import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {editScene} from '../packages/core/scene-editor.ts';
import {History} from '../packages/core/history.ts';
import {Simulation} from '../packages/core/simulation.ts';
import {findPath} from '../packages/core/pathfinding.ts';
import type {Project} from '../packages/core/model.ts';
const load=(n:string)=>JSON.parse(readFileSync(new URL('../examples/island/'+n,import.meta.url),'utf8'));
const room=(extra:Partial<Project['scene']>={}):Project=>({schemaVersion:1,id:'room',title:'Room',scene:{id:'main',width:7,height:5,tileSize:32,tiles:Array(35).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:0,y:0},{id:'bia',name:'Bia',x:0,y:4}],objects:[{id:'bush',type:'bush',x:5,y:2}],...extra}});
const rules={schemaVersion:1,attributes:[{id:'food',max:100,initial:100,perTick:0}],objectTypes:[{id:'bush',label:'Bush',interactions:[{id:'harvest',label:'Harvest',work:3,skill:'gathering',gives:[{item:'berry',count:1}]},{id:'eat',label:'Eat',work:1,effects:[{attribute:'food',delta:50}]},{id:'sell',label:'Sell',work:1,requires:[{item:'berry',count:5}]}]}],autonomy:[{attribute:'food',below:40,objectType:'bush',interaction:'eat',priority:80}]};
const run=(s:Simulation,n:number)=>Array.from({length:n},()=>s.tick()).flat();
const order=(s:Simulation,seq:number)=>s.state().orders.find(o=>o.seq===seq)!;

test('scene commands are atomic, pure and protect content on resize',()=>{
  const p=room();
  const next=editScene(p,[{type:'tile.fill',x:0,y:0,tile:'sand'},{type:'collision.set',x:3,y:3,blocked:true},{type:'region.set',id:'door',x:1,y:1,width:2,height:2,eventId:'hello'}]);
  assert.ok(next.scene.tiles.every(t=>t==='sand'));assert.equal(p.scene.tiles[0],'grass');
  assert.throws(()=>editScene(p,[{type:'tile.paint',x:0,y:0,tile:'sand'},{type:'collision.set',x:0,y:0,blocked:true}]));
  assert.throws(()=>editScene(p,[{type:'scene.resize',width:3,height:5,fill:'grass'}]),/discard/);
  assert.throws(()=>editScene(p,[{type:'tile.paint',x:7,y:0,tile:'sand'}]),/Outside/);
});
test('history undoes, redoes and ignores no-op edits',()=>{
  const h=new History({n:1});assert.equal(h.commit({n:1}),false);h.commit({n:2});
  assert.equal(h.undo().n,1);assert.equal(h.redo().n,2);h.undo();h.commit({n:3});assert.equal(h.canRedo,false);
});
test('path avoids walls and reports unreachable goals',()=>{
  const wall=new Set(['1,0','1,1']);
  assert.equal(findPath({x:0,y:0},p=>p.x===2&&p.y===0,3,3,wall)!.length,6);
  assert.equal(findPath({x:0,y:0},p=>p.x===2,3,3,new Set(['1,0','1,1','1,2'])),null);
});
test('harvest order walks, reserves, works and fills inventory',()=>{
  const s=new Simulation(room(),rules);
  const a=s.order({kind:'interact',agentId:'ana',objectId:'bush',interaction:'harvest'});
  const b=s.order({kind:'interact',agentId:'bia',objectId:'bush',interaction:'harvest'});
  s.tick();assert.equal(order(s,a).status,'active');assert.equal(order(s,b).status,'queued');
  run(s,30);
  assert.equal(order(s,a).status,'done');assert.equal(order(s,b).status,'done');
  assert.equal(s.state().agents.ana.inventory.berry,1);assert.equal(s.state().agents.bia.inventory.berry,1);
});
test('priority preempts, cancel releases, failures are explained',()=>{
  const s=new Simulation(room(),rules);
  const slow=s.order({kind:'interact',agentId:'ana',objectId:'bush',interaction:'harvest',priority:10});s.tick();
  const urgent=s.order({kind:'move',agentId:'ana',x:0,y:2,priority:90});s.tick();
  assert.equal(order(s,urgent).status,'active');assert.equal(order(s,slow).status,'queued');
  assert.equal(s.cancel(slow),true);assert.equal(s.cancel(slow),false);
  const poor=s.order({kind:'interact',agentId:'bia',objectId:'bush',interaction:'sell'});
  const wall=s.order({kind:'move',agentId:'bia',x:5,y:2});
  run(s,20);
  assert.equal(order(s,poor).reason,'missing items');assert.equal(order(s,wall).reason,'destination blocked');
  assert.throws(()=>s.order({kind:'interact',objectId:'bush',interaction:'nope'}));
});
test('autonomy satisfies needs',()=>{
  const hungry=structuredClone(rules);hungry.attributes[0].initial=10;
  const s=new Simulation(room(),hungry);run(s,40);
  assert.ok(s.state().agents.ana.attributes.food>=40);assert.ok(s.state().agents.bia.attributes.food>=40);
});
test('characters can swap ends of a map without deadlock',()=>{
  const s=new Simulation(room(),rules);
  const a=s.order({kind:'move',agentId:'ana',x:0,y:4}),b=s.order({kind:'move',agentId:'bia',x:0,y:0});
  run(s,40);assert.equal(order(s,a).status,'done');assert.equal(order(s,b).status,'done');
});
test('save/load continues identically',()=>{
  const p=load('project.json'),r=load('rules.json');
  const a=new Simulation(p,r);a.order({kind:'interact',agentId:'resident-a',objectId:'bush-a',interaction:'harvest',repeat:3});run(a,17);
  const b=new Simulation(p,r,JSON.parse(JSON.stringify(a.snapshot())));
  run(a,300);run(b,300);assert.deepEqual(b.snapshot(),a.snapshot());
});
test('entering a region is reported once with its event',()=>{
  const s=new Simulation(room({regions:[{id:'spot',x:1,y:0,width:2,height:1,eventId:'hi'}]}),rules);
  s.order({kind:'move',agentId:'ana',x:2,y:0});
  assert.deepEqual(run(s,5).filter(e=>e.type==='region.entered'),[{type:'region.entered',regionId:'spot',entityId:'ana',eventId:'hi'}]);
});

import {actionCatalogue,EventRunner} from '../packages/core/events.ts';
import {newStep} from '../packages/core/event-editor.ts';
import {previewPort} from '../packages/studio/preview-port.ts';
import {TriggerDispatcher,regionTriggers} from '../packages/core/triggers.ts';
const silent={showDialogue:async()=>{},chooseDialogue:async()=>'sim'};
test('Studio preview supports every catalogue action with its default step',async()=>{
  const other={id:'other',steps:[]};
  for(const action of actionCatalogue()){
    const step=newStep(action.id,{entityIds:['ana'],recipeIds:['other']});
    if('durationMs'in step&&!['scene.transition','audio.crossfade'].includes(step.action))step.durationMs=0;
    await new EventRunner().run({id:'root',steps:[step]},previewPort(silent,()=>{}),['ana'],[other]);
  }
});
test('scene regions dispatch through TriggerDispatcher',async()=>{
  const regions=[{id:'spot',eventId:'hi'},{id:'empty'}],lines:string[]=[];
  const d=new TriggerDispatcher(regionTriggers(regions),[{id:'hi',steps:[{action:'camera.reset',durationMs:0}]}],['ana']);
  const result=await d.dispatch({type:'region.enter',regionId:'spot',entityId:'ana'},new EventRunner(),previewPort(silent,l=>lines.push(l)));
  assert.deepEqual(result.executed,['region-spot']);assert.deepEqual(lines,['câmera: normal']);
});
