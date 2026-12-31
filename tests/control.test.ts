import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import type {Rules} from '../packages/core/rules.ts';

const rules:Rules={schemaVersion:1,attributes:[],autonomy:[],objectTypes:[]};
const map=(id:string,entities:{id:string;name:string;x:number;y:number}[])=>({id,width:6,height:4,tileSize:32,tiles:Array(24).fill('grass'),blocked:[],entities});
const project=(control?:'none')=>({schemaVersion:1 as const,id:'p',title:'P',...(control?{settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control}}:{}),
  scene:map('a',[{id:'player',name:'Herói',x:1,y:1},{id:'ana',name:'Ana',x:3,y:1}]),maps:[map('b',[])]});
const ids=(g:Game)=>g.characters().map(c=>c.id).sort();

test('taking over another character leaves the first one behind, also across maps and saves',()=>{
  const g=new Game(project(),rules);
  g.control('ana');
  assert.equal(g.playerId,'ana');assert.deepEqual(g.position,{x:3,y:1});
  g.travelTo('b');assert.deepEqual(ids(g),['ana']);
  g.control('ana');
  const again=new Game(project(),rules,g.save());
  assert.equal(again.playerId,'ana');assert.equal(again.mapId,'b');assert.deepEqual(ids(again),['ana']);
  again.travelTo('a');assert.deepEqual(ids(again),['ana','player']);
  again.control('player');again.travelTo('b');
  assert.deepEqual(ids(again),['player']);
  again.travelTo('a');assert.deepEqual(ids(again),['ana','player']);
});
test('without a controlled character, anyone can be sent walking',()=>{
  const g=new Game(project('none'),rules);
  for(const id of ['player','ana']){
    g.direct(id,{x:4,y:3});
    for(let i=0;i<20;i++)g.tick();
    assert.deepEqual(g.actorCell(id),{x:4,y:3},id);
    g.direct(id,{x:id==='player'?0:5,y:0});for(let i=0;i<20;i++)g.tick();
  }
  assert.throws(()=>g.control('ana'),/não tem personagem fixo/);
});
