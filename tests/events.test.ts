import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventRunner,validateRecipe} from '../packages/core/events.ts';
import type {EventPort} from '../packages/core/events.ts';
const port=(calls:string[],choice='yes'):EventPort=>({showDialogue:async(s,t)=>{calls.push(s+':'+t);},chooseDialogue:async()=>choice,focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{}});
const root={id:'ask',steps:[{action:'dialogue.choose',speaker:'Tavares',text:'Help?',choices:[{id:'yes',text:'Yes'},{id:'no',text:'No'}],storeAs:'answer'},{action:'event.if',key:'answer',equals:'yes',then:'accept',else:'decline'}]};
const library=[{id:'accept',steps:[{action:'state.set',key:'helped',value:true},{action:'event.call',recipeId:'thanks'}]},{id:'thanks',steps:[{action:'dialogue.show',speaker:'Tavares',text:'Thanks'}]},{id:'decline',steps:[{action:'dialogue.show',speaker:'Tavares',text:'Later'}]}];
test('choice branches and common subrecipe reuse; state survives round trip',async()=>{
 const calls:string[]=[];const runner=new EventRunner();await runner.run(root,port(calls),[],library);
 assert.deepEqual(calls,['Tavares:Thanks']);assert.deepEqual(new EventRunner(runner.snapshot()).snapshot(),runner.snapshot());
 assert.deepEqual(runner.snapshot().values,[{key:'answer',value:'yes'},{key:'helped',value:true}]);
 const no=new EventRunner();await no.run(root,port(calls,'no'),[],library);assert.equal(calls.at(-1),'Tavares:Later');assert.equal(no.snapshot().values.length,1);
});
test('all branch references, unknown entities and recursion rejected before effects',async()=>{
 const calls:string[]=[];
 await assert.rejects(new EventRunner().run(root,port(calls),[],library.slice(0,2)),/Unknown recipe/);
 assert.throws(()=>validateRecipe({id:'loop',steps:[{action:'event.call',recipeId:'loop'}]}),/Recursive/);
 assert.throws(()=>validateRecipe(root,[],[...library,{id:'bad',steps:[{action:'camera.focus',entityId:'ghost',zoom:2,durationMs:0}]}]),/Unknown entity/);
 const missing=port(calls);delete missing.chooseDialogue;
 await assert.rejects(new EventRunner().run(root,missing,[],library),/Unsupported/);assert.deepEqual(calls,[]);
});
test('state changes commit only after successful full recipe',async()=>{
 const runner=new EventRunner();const p=port([]);p.showDialogue=async()=>{throw Error('failed')};
 await assert.rejects(runner.run(root,p,[],library),/failed/);assert.deepEqual(runner.snapshot().values,[]);assert.equal(runner.active,false);
 await assert.rejects(runner.run(root,port([],'invalid'),[],library),/Unknown dialogue choice/);
});
test('strict schemas reject duplicate choices, recursive chains, and malformed saved state',()=>{
 const bad=structuredClone(root);bad.steps[0].choices![1].id='yes';
 assert.throws(()=>validateRecipe(bad,[],library));
 assert.throws(()=>new EventRunner({schemaVersion:1,values:[{key:'x',value:true},{key:'x',value:false}]}));
 const long=Array.from({length:34},(_,i)=>({id:'r'+i,steps:i<33?[{action:'event.call',recipeId:'r'+(i+1)}]:[]}));
 assert.throws(()=>validateRecipe(long[0],[],long.slice(1)),/depth|expansion/);
});
import {moduleCatalogue} from '../packages/core/modules.ts';
test('module catalogue has distinct IDs, core for both profiles and no active 3d adapter',()=>{
 const modules=moduleCatalogue();assert.equal(new Set(modules.map(m=>m.id)).size,modules.length);
 assert.equal(modules.find(m=>m.id==='world3d')?.availability,'planned');
 assert.equal(modules.find(m=>m.id==='rex')?.availability,'optional');
});

import {EventCancelled} from '../packages/core/events.ts';
import {TriggerDispatcher} from '../packages/core/triggers.ts';
test('cancellation passes a signal, rolls back event values and holds the lock during cleanup',async()=>{
 const runner=new EventRunner();const calls:string[]=[];let entered!:()=>void;
 const started=new Promise<void>(r=>entered=r);
 const p=port(calls);
 p.wait=async(_ms,signal)=>new Promise<void>((_r,reject)=>{entered();signal!.addEventListener('abort',()=>reject(signal!.reason),{once:true});});
 p.finish=outcome=>{calls.push(outcome);assert.equal(runner.active,true);};
 const pending=runner.run({id:'cancel',steps:[{action:'state.set',key:'temp',value:1},{action:'wait',durationMs:1000},{action:'dialogue.show',speaker:'a',text:'b'}]},p);
 await started;assert.ok(runner.cancel());assert.equal(runner.cancel(),false);
 await assert.rejects(pending,EventCancelled);assert.deepEqual(calls,['cancelled']);assert.equal(runner.active,false);assert.deepEqual(runner.snapshot().values,[]);
});
test('trigger dispatch prioritizes, persists once, and validates all recipe references',async()=>{
 const recipes=[{id:'one',steps:[{action:'dialogue.show',speaker:'a',text:'one'}]},{id:'two',steps:[{action:'dialogue.show',speaker:'a',text:'two'}]}];
 const triggers=[{id:'low',when:{type:'interaction',targetId:'a'},recipeId:'two'},{id:'high',when:{type:'interaction',targetId:'a'},recipeId:'one',once:true,priority:5}];
 const calls:string[]=[];const d=new TriggerDispatcher(triggers,recipes);
 assert.deepEqual((await d.dispatch({type:'interaction',targetId:'a'},new EventRunner(),port(calls))).executed,['high','low']);
 const restored=new TriggerDispatcher(triggers,recipes,undefined,d.snapshot());
 await restored.dispatch({type:'interaction',targetId:'a'},new EventRunner(),port(calls));assert.deepEqual(calls,['a:one','a:two','a:two']);
 assert.throws(()=>new TriggerDispatcher([{...triggers[0],recipeId:'bad'}],recipes),/Missing trigger recipe/);
});

test('a skippable cutscene skips cleanly: ends as skipped, keeps the state it wrote, holds lock for cleanup',async()=>{
 const runner=new EventRunner();const calls:string[]=[];let entered!:()=>void;
 const started=new Promise<void>(r=>entered=r);
 const p=port(calls);
 p.wait=async(_ms,signal)=>new Promise<void>((_r,reject)=>{entered();signal!.addEventListener('abort',()=>reject(signal!.reason),{once:true});});
 p.finish=outcome=>{calls.push(outcome);assert.equal(runner.active,true);};
 const pending=runner.run({id:'casa-nova',skippable:true,steps:[{action:'state.set',key:'saw',value:true},{action:'wait',durationMs:1000},{action:'dialogue.show',speaker:'a',text:'b'}]},p);
 await started;
 assert.equal(runner.canSkip,true);
 assert.equal(runner.skip(),true);
 assert.equal(runner.skip(),false);
 await pending;
 assert.deepEqual(calls,['skipped']);
 assert.equal(runner.active,false);
 assert.deepEqual(runner.snapshot().values,[{key:'saw',value:true}]);
});
test('an event that is not skippable cannot be skipped',async()=>{
 const runner=new EventRunner();const calls:string[]=[];let entered!:()=>void;
 const started=new Promise<void>(r=>entered=r);
 const p=port(calls);p.wait=async(_ms,signal)=>new Promise<void>((_r,reject)=>{entered();signal!.addEventListener('abort',()=>reject(signal!.reason),{once:true});});
 const pending=runner.run({id:'plain',steps:[{action:'wait',durationMs:1000}]},p);
 await started;assert.equal(runner.canSkip,false);assert.equal(runner.skip(),false);
 assert.equal(runner.cancel(),true);await assert.rejects(pending,EventCancelled);
});

