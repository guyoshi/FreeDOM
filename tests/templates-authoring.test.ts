import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileEventPackage,cameraTemplates} from '../packages/core/event-templates.ts';
import {createWorkspace,editWorkspace,inspectWorkspace,authoringCatalogue} from '../packages/core/authoring.ts';
import {EventRunner,actionCatalogue} from '../packages/core/events.ts';
import type {EventPort} from '../packages/core/events.ts';
import {readFileSync} from 'node:fs';
const pkg=()=>{const p=JSON.parse(readFileSync('examples/demo/event-package.json','utf8'));return {...p,templates:[...cameraTemplates,...p.templates]};};
const calls:string[]=[];
const port:EventPort={showDialogue:async(s,t)=>{calls.push(s+':'+t);},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{}};
test('templates bind per instance, local keys remain independent; localization fallback and preset',async()=>{
 const library=compileEventPackage(pkg(),['ana'],'en-GB');
 assert.equal(library.find(r=>r.id==='focus-ana')!.steps[0].action,'camera.focus');
 const r=new EventRunner();await r.run(library[0],port,['ana'],library.slice(1));
 assert.ok(calls.includes('Ana:Welcome to the demo.'));assert.ok(calls.includes('Bruno:Welcome to the demo.'));
 assert.deepEqual(r.snapshot().values,[{key:'talk-ana--visited',value:true},{key:'talk-bruno--visited',value:true}]);
 const fallback=compileEventPackage(pkg(),['ana'],'fr-FR');assert.ok(JSON.stringify(fallback).includes('Bem-vindo à demo.'));
});
test('template validation rejects bad bindings and invalid entity refs before effects',()=>{
 const p=pkg();p.instances[0].args.speaker=9;assert.throws(()=>compileEventPackage(p,['ana']),/argument/);
 assert.throws(()=>compileEventPackage(pkg(),['wrong']),/Unknown entity/);
 const missing=pkg();missing.instances[0].args.extra=true;assert.throws(()=>compileEventPackage(missing,['ana']),/Unknown argument/);
});
test('compound branch with AND, OR, NOT and numeric comparison',async()=>{
 const root={id:'root',steps:[{action:'state.set',key:'xp',value:8},{action:'event.branch',condition:{op:'all',conditions:[{op:'gte',key:'xp',value:5},{op:'any',conditions:[{op:'not',condition:{op:'exists',key:'blocked'}},{op:'eq',key:'blocked',value:false}]}]},then:'good',else:'bad'}]};
 const r=new EventRunner();await r.run(root,port,[],[{id:'good',steps:[{action:'state.set',key:'passed',value:true}]},{id:'bad',steps:[]}]);
 assert.equal(r.snapshot().values.find(x=>x.key==='passed')?.value,true);assert.ok(actionCatalogue().find(a=>a.id==='event.branch'));
});
test('workspace create, atomic dry run and optional module requests',()=>{
 const w=createWorkspace({id:'demo',title:'Demo',width:8,height:8});
 const result=editWorkspace(w,[{type:'scene.edit',commands:[{type:'entity.place',id:'a',name:'A',x:1,y:1}]},{type:'module.select',id:'rex',enabled:true}]);
 assert.equal(w.project.scene.entities.length,0);assert.equal(result.after.scene.entities,1);assert.equal(result.requestedModules[0].id,'rex');assert.equal(inspectWorkspace(w).modules.find(m=>m.id==='rex')?.selection,'disabled');
 assert.throws(()=>editWorkspace(w,[{type:'module.select',id:'phaser',enabled:false}]),/required/);
 assert.throws(()=>createWorkspace({id:'demo',title:'Demo',width:8,height:8,profile:'3d'}));
 assert.ok(authoringCatalogue().command);
});
import {validateAnimations} from '../packages/core/sprite-animation.ts';
test('sprite animation validates frame indexes and anchors',()=>{
 const m={schemaVersion:1,frameWidth:8,frameHeight:8,anchor:{x:.5,y:1},frames:[{sourceIndex:0,atlasRect:{x:0,y:0,w:8,h:8}}]};
 const a={id:'walk-down',frames:[0,0],fps:8,loop:true,anchor:{x:.5,y:1}};
 assert.equal(validateAnimations(m,[a]).animations[0].frames.length,2);
 assert.throws(()=>validateAnimations(m,[{...a,frames:[1]}]),/Quadro inexistente/);
});
