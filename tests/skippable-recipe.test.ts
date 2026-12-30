import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace,validateWorkspace,editWorkspace} from '../packages/core/authoring.ts';
import {compileEventPackage} from '../packages/core/event-templates.ts';

test('workspace opens with skippable cutscene recipes and keeps the flag',()=>{
  const w=createWorkspace({id:'jogo',title:'Jogo',width:4,height:3});
  const recipes=Array.from({length:15},(_,i)=>({id:'cena-'+i,steps:[{action:'wait',durationMs:1000}],...(i>=10?{skippable:true}:{})}));
  const loaded=validateWorkspace(JSON.parse(JSON.stringify({...w,recipes})));
  assert.equal(loaded.recipes.length,15);
  assert.equal(loaded.recipes[14].skippable,true);
  const edited=editWorkspace(loaded,[{type:'recipes.replace',recipes}]);
  assert.equal(edited.workspace.recipes[10].skippable,true);
});

test('event package keeps skippable on compiled recipes',()=>{
  const out=compileEventPackage({schemaVersion:1,templates:[],instances:[],recipes:[{id:'cena',steps:[{action:'wait',durationMs:1000}],skippable:true}]});
  assert.equal(out[0].skippable,true);
});
