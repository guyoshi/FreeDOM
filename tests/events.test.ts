import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventRunner,validateRecipe} from '../packages/core/events.ts';
import type {EventPort} from '../packages/core/events.ts';
const port=(calls:string[],choice='yes'):EventPort=>({showDialogue:async(s,t)=>{calls.push(s+':'+t);},chooseDialogue:async()=>choice,focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{}});
const root={id:'ask',steps:[{action:'dialogue.choose',speaker:'Lina',text:'Help?',choices:[{id:'yes',text:'Yes'},{id:'no',text:'No'}],storeAs:'answer'},{action:'event.if',key:'answer',equals:'yes',then:'accept',else:'decline'}]};
const library=[{id:'accept',steps:[{action:'state.set',key:'helped',value:true},{action:'event.call',recipeId:'thanks'}]},{id:'thanks',steps:[{action:'dialogue.show',speaker:'Lina',text:'Thanks'}]},{id:'decline',steps:[{action:'dialogue.show',speaker:'Lina',text:'Later'}]}];
test('choice branches and common subrecipe reuse; state survives round trip',async()=>{
 const calls:string[]=[];const runner=new EventRunner();await runner.run(root,port(calls),[],library);
 assert.deepEqual(calls,['Lina:Thanks']);assert.deepEqual(new EventRunner(runner.snapshot()).snapshot(),runner.snapshot());
 assert.deepEqual(runner.snapshot().values,[{key:'answer',value:'yes'},{key:'helped',value:true}]);
 const no=new EventRunner();await no.run(root,port(calls,'no'),[],library);assert.equal(calls.at(-1),'Lina:Later');assert.equal(no.snapshot().values.length,1);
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
