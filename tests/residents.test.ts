import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';
import {editMap,editScene} from '../packages/core/scene-editor.ts';
import {validateProject,characterIds} from '../packages/core/model.ts';
import type {Project,Scene} from '../packages/core/model.ts';
import {rulesSchema} from '../packages/core/rules.ts';
import {activeSlot} from '../packages/core/residents.ts';

const rules=rulesSchema.parse({schemaVersion:1,attributes:[],objectTypes:[],autonomy:[]});
const map=(id:string,entities:Scene['entities'],links:Scene['links']):Scene=>({id,width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities,links});
/** 1 real second per game hour. */
const project=():Project=>({schemaVersion:1,id:'town',title:'Town',routine:{startHour:8,dayLengthMs:24000},
  scene:map('square',[{id:'player',name:'Eu',x:0,y:0},{id:'extra',name:'Figurante',x:7,y:4}],[{id:'to-home',x:7,y:0,toScene:'home',toX:1,toY:1}]),
  maps:[map('home',[],[{id:'to-square',x:0,y:4,toScene:'square',toX:6,toY:0}])],
  residents:[{id:'bia',name:'Bia',eventId:'oi',schedule:[{hour:8,mapId:'square',x:3,y:2},{hour:20,mapId:'home',x:4,y:2}]}]});
const at=(game:Game,id='bia')=>game.characters().find(c=>c.id===id);
const until=(game:Game,hour:number)=>{for(let i=0;i<500&&!(game.hour>=hour&&game.hour<hour+1);i++)game.tick();};
const run=(game:Game,ticks:number)=>{for(let i=0;i<ticks;i++)game.tick();};

test('the schedule picks the slot, including the night before the first one',()=>{
  const bia=project().residents![0];
  assert.equal(activeSlot(bia,8).mapId,'square');
  assert.equal(activeSlot(bia,23).mapId,'home');
  assert.equal(activeSlot(bia,3).mapId,'home');
});
test('a global NPC exists once, where the hour says; extras stay local',()=>{
  const game=new Game(project(),rules);
  assert.deepEqual([at(game)!.x,at(game)!.y],[3,2]);
  assert.equal(game.map.entities.some(e=>e.id==='bia'),true);
  game.travelTo('home');
  assert.equal(at(game),undefined);
  assert.equal(at(game,'extra'),undefined);
});
test('she walks out at the passage and is at home on arrival there',()=>{
  const game=new Game(project(),rules);
  until(game,20);
  run(game,10);
  assert.equal(at(game),undefined);
  assert.equal(game.map.entities.some(e=>e.id==='bia'),false);
  game.travelTo('home');
  assert.deepEqual([at(game)!.x,at(game)!.y],[4,2]);
  game.travelTo('square');
  assert.equal(at(game),undefined);
});
test('she walks in while the player is watching',()=>{
  const game=new Game({...project(),routine:{startHour:6,dayLengthMs:24000}},rules);
  assert.equal(at(game),undefined);
  until(game,8);
  run(game,30);
  assert.deepEqual([at(game)!.x,at(game)!.y],[3,2]);
});
test('hour and belongings survive save and load; day/night clock takes over the schedule',()=>{
  const game=new Game(project(),rules);
  game.sim.setState('bia','humor','feliz');
  until(game,12);
  const loaded=new Game(project(),rules,JSON.parse(JSON.stringify(game.save())));
  assert.equal(loaded.hour,game.hour);
  assert.equal(loaded.sim.agentState('bia')!.states.humor,'feliz');
  loaded.travelTo('home');loaded.travelTo('square');
  assert.equal(loaded.sim.agentState('bia')!.states.humor,'feliz');
  loaded.setClock(false,22,24000);
  run(loaded,40);
  assert.equal(at(loaded),undefined);
});
test('commands: promote a character, edit from another map, validate places and ids',()=>{
  const p=project();
  const promoted=editScene(p,[{type:'resident.promote',id:'extra'}]);
  assert.equal(promoted.scene.entities.some(e=>e.id==='extra'),false);
  assert.deepEqual(promoted.residents!.find(r=>r.id==='extra')!.schedule,[{hour:0,mapId:'square',x:7,y:4}]);
  assert.equal(characterIds(promoted).includes('extra'),true);
  const removed=editMap(p,'home',[{type:'resident.remove',id:'bia'}]);
  assert.equal(removed.residents!.length,0);
  assert.throws(()=>editScene(p,[{type:'resident.promote',id:'player'}]));
  assert.throws(()=>validateProject({...p,residents:[{...p.residents![0],id:'extra'}]}),/Duplicate global/);
  assert.throws(()=>validateProject({...p,residents:[{...p.residents![0],schedule:[{hour:1,mapId:'nowhere',x:0,y:0}]}]}),/schedule place/);
});
test('a saved game keeps its hour even without scheduled residents',()=>{
  const p={...project(),residents:undefined} as Project,g=new Game(p,rules);
  for(let i=0;i<30;i++)g.tick();
  const hour=g.hour;assert.notEqual(hour,8);
  assert.equal(new Game(p,rules,structuredClone(g.save())).hour,hour);
});
