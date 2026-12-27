import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceHour,daylight,OccluderGrid,sceneOccluders,shadowWedges} from '../packages/core/lighting.ts';
import {editScene} from '../packages/core/scene-editor.ts';
import {benchmarkProject} from '../packages/core/benchmark-map.ts';
import {validateRecipe} from '../packages/core/events.ts';
test('day/night wraps and interpolates continuously',()=>{
 assert.equal(daylight(24),daylight(0));assert.equal(daylight(12),'#ffffff');assert.notEqual(daylight(6),daylight(5));assert.equal(advanceHour(23,2000,24000),1);
});
test('grid rays stop at exact obstacle edge, ignore cells beyond radius and support all directions',()=>{
 const g=new OccluderGrid(8,8,32,[{x:3,y:2},{x:1,y:2}]);const p={x:80,y:80};
 assert.equal(g.ray(p,0,100),16);assert.equal(g.ray(p,Math.PI,100),16);assert.equal(g.ray(p,Math.PI/2,100),100);assert.equal(g.ray(p,0,10),10);
 assert.ok(shadowWedges(g,p,100).length>0);assert.equal(shadowWedges(new OccluderGrid(8,8,32,[]),p,100).length,0);
});
test('occluder authoring is independent of collisions and legacy trees are preserved',()=>{
 const p=benchmarkProject(16),next=editScene(p,[{type:'occluder.set',x:3,y:4,enabled:true}]);
 assert.equal(next.scene.blocked.length,0);assert.ok(sceneOccluders(next.scene).has(3,4));
 assert.ok(sceneOccluders(next.scene).count>=sceneOccluders(p.scene).count);
});
test('scene transitions can only be terminal and direct',()=>{
 const transition={action:'scene.transition',sceneId:'preview-b',durationMs:500,style:'crossfade'};
 validateRecipe({id:'a',steps:[transition]});
 assert.throws(()=>validateRecipe({id:'a',steps:[transition,{action:'fx.clear'}]}),/final action/);
 assert.throws(()=>validateRecipe({id:'a',steps:[{action:'event.call',recipeId:'b'}]},[],[{id:'b',steps:[transition]}]),/direct recipes/);
});

import {createWorkspace,editWorkspace,validateWorkspace} from '../packages/core/authoring.ts';
test('scene startup effect binding survives workspace export and refuses a missing or narrative recipe',()=>{
 const w=createWorkspace({id:'test-map',title:'Map',width:16,height:16});
 const commands=[{type:'recipes.replace',recipes:[{id:'fx',steps:[{action:'daynight.set',enabled:true,dayLengthMs:1000,startHour:12}]}]},{type:'scene.edit',commands:[{type:'scene.effects.set',recipeId:'fx'}]}];
 const next=editWorkspace(w,commands).workspace;
 assert.equal(validateWorkspace(JSON.parse(JSON.stringify(next))).project.scene.startEffectsId,'fx');
 assert.throws(()=>validateWorkspace({...next,recipes:[]}),/Missing scene startup/);
 assert.throws(()=>validateWorkspace({...next,recipes:[{id:'fx',steps:[{action:'dialogue.show',speaker:'A',text:'Hi'}]}]}),/presentation actions/);
});
