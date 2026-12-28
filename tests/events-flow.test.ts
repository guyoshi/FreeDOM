import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {editMap} from '../packages/core/scene-editor.ts';
import {EventRunner} from '../packages/core/events.ts';
import {movementPort} from '../packages/core/event-movement.ts';
import {previewPort} from '../packages/studio/preview-port.ts';
import {activePage} from '../packages/core/pages.ts';
import {resolveParams} from '../packages/extensions/types.ts';
import type {Extension} from '../packages/extensions/types.ts';
const sample:Extension={name:'exemplo',title:'Exemplo',description:'',params:{side:'left',share:.5},async run(){}};
const quiet={showDialogue:async()=>{}};
const world=(pages:unknown)=>{
  const w=newGame('blank','E',12,10);
  w.project.scene.entities=w.project.scene.entities.filter(e=>e.id==='player');
  w.project=editMap(w.project,w.project.scene.id,[{type:'entity.place',id:'ana',name:'Ana',x:6,y:3},{type:'event.pages',target:'entity',id:'ana',pages:pages as never}]);
  return w;
};
test('a page condition switches on the character own memory',async()=>{
  const pages=[{trigger:'interact',eventId:'first'},{trigger:'interact',eventId:'again',condition:{op:'exists',key:'self-seen'}}];
  const runner=new EventRunner(),holder={id:'ana',pages} as never;
  assert.equal(activePage(holder,runner.read())!.eventId,'first');
  await runner.run({id:'first',steps:[{action:'state.set',key:'self-seen',value:true}]},previewPort(quiet,()=>{}),['ana'],[],{owner:'ana'});
  assert.equal(activePage(holder,runner.read())!.eventId,'again');
  assert.equal(activePage({id:'bia',pages} as never,runner.read())!.eventId,'first','another character has its own memory');
  assert.equal(new EventRunner(runner.snapshot()).read().get('self-ana--seen'),true,'survives a save');
});
test('touch fires on arrival, automatic pages once while active',()=>{
  const w=world([{trigger:'touch',eventId:'hit'}]),g=new Game(w.project,w.rules);
  assert.deepEqual(g.poll(),[]);
  assert.ok(g.stepActor('player',{x:6,y:4},true));
  assert.deepEqual(g.poll(),[{type:'event.trigger',eventId:'hit',owner:'ana',trigger:'touch'}]);
  assert.deepEqual(g.poll(),[],'standing still does not repeat');
  const auto=world([{trigger:'auto',eventId:'intro'}]),a=new Game(auto.project,auto.rules);
  assert.equal(a.poll().length,1);assert.equal(a.poll().length,0);
});
test('events walk, face and teleport characters',async()=>{
  const w=world(null),g=new Game(w.project,w.rules),port=previewPort(quiet,()=>{},movementPort(g,{sleep:async()=>{},changed:()=>{}}));
  await new EventRunner().run({id:'m',steps:[{action:'move.to',entityId:'ana',x:8,y:6,wait:true},{action:'move.route',entityId:'ana',steps:['left','down-left'],wait:true},{action:'move.face',entityId:'ana',direction:'up'}]},port,['ana','player']);
  assert.deepEqual(g.actorCell('ana'),{x:6,y:7});
  assert.equal(g.characters().find(c=>c.id==='ana')!.look,'up');
  await new EventRunner().run({id:'t',steps:[{action:'move.teleport',entityId:'ana',x:1,y:1}]},port,['ana','player']);
  assert.deepEqual(g.actorCell('ana'),{x:1,y:1});
});
test('parallel pages may not block or push the player',async()=>{
  const g=new Game(world(null).project,newGame('blank','x').rules),port=previewPort(quiet,()=>{},movementPort(g,{parallel:true,sleep:async()=>{},changed:()=>{}}));
  await assert.rejects(new EventRunner().run({id:'p',steps:[{action:'dialogue.show',speaker:'a',text:'b'}]},port,['ana'],[],{parallel:true}),/paralelo/);
  await assert.rejects(new EventRunner().run({id:'p',steps:[{action:'move.route',entityId:'player',steps:['up'],wait:true}]},port,['player'],[],{parallel:true}),/jogador/);
});
test('side by side runners do not undo each other',async()=>{
  const runner=new EventRunner(),other=runner.fork(),port=previewPort(quiet,()=>{});
  const slow=other.run({id:'a',steps:[{action:'state.set',key:'a',value:1},{action:'wait',durationMs:20}]},port);
  await runner.run({id:'b',steps:[{action:'state.set',key:'b',value:2}]},port);await slow;
  assert.deepEqual([...runner.read().keys()].sort(),['a','b']);
});
test('custom effects validate their parameters',()=>{
  assert.equal(resolveParams(sample,{side:'right'}).share,.5);
  assert.throws(()=>resolveParams(sample,{share:'muito'}));
  assert.throws(()=>resolveParams(sample,{other:1}));
});
