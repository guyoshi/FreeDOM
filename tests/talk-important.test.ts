import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';

const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const project=(eventId:string)=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const},
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],
    entities:[{id:'lino',name:'Tavares',x:1,y:1,pages:[{trigger:'interact' as const,eventId,important:true}]}]}});

test('talking clears that important talk, a new important talk still alerts',()=>{
  const g=new Game(project('talk-lino') as never,rules);
  assert.equal(g.talkTo('lino')?.important,true);
  g.talked('lino');
  assert.equal(g.talkTo('lino')?.eventId,'talk-lino','the dialogue itself stays available');
  assert.equal(g.talkTo('lino')?.important,undefined,'the red dot is gone after talking');
  const again=new Game(project('talk-lino') as never,rules,g.save());
  assert.equal(again.talkTo('lino')?.important,undefined,'seen survives the save');
  const fresh=new Game(project('talk-novo') as never,rules,g.save());
  assert.equal(fresh.talkTo('lino')?.important,true,'a different important talk alerts again');
});

test('arrival greeting is lit first, once, and never late in an old save',()=>{
  const p=project('talk-lino') as never as {settings:Record<string,unknown>};
  (p.settings as {start:unknown}).start={greeting:{lino:'chegada-lino'}};
  const g=new Game(p as never,rules);
  assert.deepEqual(g.talkTo('lino'),{eventId:'chegada-lino',owner:'lino',important:true});
  g.talked('lino');
  assert.equal(g.talkTo('lino')?.eventId,'talk-lino','common talk takes over after the greeting');
  const again=new Game(p as never,rules,g.save());
  assert.equal(again.talkTo('lino')?.eventId,'talk-lino','greeting seen survives the save');
});
