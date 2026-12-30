import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {slice,clipFor,fromStudio} from '../packages/core/characters.ts';
import {editCharacters} from '../packages/core/character-editor.ts';
import {Game} from '../packages/core/game.ts';
import {Simulation} from '../packages/core/simulation.ts';
import {rulesSchema} from '../packages/core/rules.ts';
const load=(n:string)=>JSON.parse(readFileSync(new URL('../examples/demo/'+n,import.meta.url),'utf8'));
const project=load('project.json'),rules=rulesSchema.parse(load('rules.json'));
const png='data:image/png;base64,AAAA';
const hero={type:'character.put',character:{id:'ferreiro',name:'Ferreiro',speed:2}};
const clip=(s:ReturnType<typeof slice>,id:string)=>s.animations.find(a=>a.id===id)!.frames;

test('layouts cut the usual sheets',()=>{
  const rpg=slice('rpgmaker',png,96,128);
  assert.equal(rpg.frames.length,12);assert.deepEqual(clip(rpg,'walk-up'),[9,10,11,10]);assert.deepEqual(clip(rpg,'idle-down'),[1]);
  const lpc=slice('lpc',png,576,256);
  assert.deepEqual(clip(lpc,'walk-down'),[19,20,21,22,23,24,25,26]);
  const full=slice('lpc',png,832,1344);
  assert.equal(full.frames.length,273);assert.equal(clip(full,'idle-up')[0],104);
  assert.throws(()=>slice('rpgmaker',png,100,128),/não divide/);
});
test('missing animations fall back and mirror',()=>{
  const s=slice('grid4',png,64,64);s.animations=s.animations.filter(a=>!a.id.endsWith('left')&&a.id!=='idle-up');
  assert.equal(clipFor(s,'walk','left')!.flip,true);
  assert.equal(clipFor(s,'idle','up')!.clip.frames.length,1);
});
test('studio export becomes a sprite, ignoring other clip names',()=>{
  const studio={manifest:{anchor:{x:.5,y:1},frames:[{atlasRect:{x:0,y:0,w:8,h:8}},{atlasRect:{x:8,y:0,w:8,h:8}}]},animations:[{id:'walk-down',frames:[0,1],fps:6},{id:'attack',frames:[1],fps:6}]};
  assert.deepEqual(fromStudio(studio,png,16,8).animations.map(a=>a.id),['walk-down','idle-down']);
});
test('one model serves many instances; removal clears references; commands are atomic',()=>{
  const before=structuredClone(project);
  const ids=project.scene.entities.map((e:{id:string})=>e.id);
  const next=editCharacters(project,[hero,...ids.map((entityId:string)=>({type:'character.assign',sceneId:project.scene.id,entityId,model:'ferreiro'})),
    {type:'character.assign',sceneId:project.scene.id,entityId:ids[0],speed:6}]);
  const game=new Game(next,rules);
  assert.equal(game.modelOf(ids[0])!.name,'Ferreiro');assert.equal(game.speedOf(ids[0]),6);
  if(ids[1])assert.equal(game.speedOf(ids[1]),2);
  assert.equal(editCharacters(next,[{type:'character.remove',id:'ferreiro'}]).scene.entities.some(e=>e.model),false);
  assert.throws(()=>editCharacters(project,[hero,{type:'character.assign',sceneId:project.scene.id,entityId:'ninguem',model:'ferreiro'}]));
  assert.deepEqual(project,before);
});
test('a slower character walks fewer cells per tick, deterministically',()=>{
  const flat={schemaVersion:1,id:'t',title:'t',scene:{id:'m',width:20,height:1,tileSize:32,tiles:Array(20).fill('grass'),blocked:[],entities:[{id:'a',name:'A',x:0,y:0}]}};
  const walk=(p:unknown)=>{const s=new Simulation(p,rules);s.manual.add('a');s.order({kind:'move',agentId:'a',x:19,y:0,priority:1});for(let i=0;i<10;i++)s.tick();return s.state().world.entities[0].x;};
  assert.equal(walk(flat),10);
  assert.equal(walk(editCharacters(flat as never,[{type:'character.put',character:{id:'lento',name:'Lento',speed:1}},{type:'character.assign',sceneId:'m',entityId:'a',model:'lento'}])),3);
});


test('resident action clips preserve explicit direction and fall back safely',()=>{
  const s=slice('grid4',png,64,64);
  s.animations.push({id:'work-up',frames:[12,13],fps:6},{id:'sleep-down',frames:[0,1],fps:2});
  assert.equal(clipFor(s,'work','up')!.clip.id,'work-up');
  assert.equal(clipFor(s,'sleep','right')!.clip.id,'sleep-down');
  assert.equal(clipFor(s,'collect','left')!.clip.id,'idle-left');
  assert.equal(clipFor(s,'tired','right')!.clip.id,'walk-right');
});
