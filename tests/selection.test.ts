import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,TICK_MS} from '../packages/core/game.ts';
import {ResidentFocus,ALERT_HOLD_SECONDS} from '../packages/core/selection.ts';
import type {Rules} from '../packages/core/rules.ts';

const rules:Rules={schemaVersion:1,attributes:[],autonomy:[],objectTypes:[]};
const project=()=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const},
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],
    entities:[{id:'ana',name:'Ana',x:1,y:2},{id:'bia',name:'Bia',x:6,y:4}]}});
const ticks=(g:Game,n:number)=>{for(let i=0;i<n;i++)g.tick();};

test('selecting a resident opens the card without holding them: the routine goes on',()=>{
  const g=new Game(project(),rules);
  g.direct('ana',{x:6,y:2});
  g.select('ana');
  assert.equal(g.focus.card,'ana');
  assert.equal(g.focus.cardVisible,true);
  assert.equal(g.attending,null);
  assert.equal(g.sim.held.size,0);
  ticks(g,30);
  assert.deepEqual(g.actorCell('ana'),{x:6,y:2});
  // The card stays open on whoever was picked, wherever they walked to.
  assert.equal(g.focus.card,'ana');
});

test('a talk and the order mode hold the resident, and closing each lets go at once',()=>{
  const g=new Game(project(),rules);
  g.select('ana');
  g.direct('ana',{x:6,y:2});
  g.holdFor('ana','talk');
  assert.equal(g.attending,'ana');
  assert.deepEqual([...g.sim.held],['ana']);
  ticks(g,10);
  assert.deepEqual(g.actorCell('ana'),{x:1,y:2});
  // Closing the order mode must not cut the talk short, or the other way.
  g.releaseHold('order');
  assert.equal(g.attending,'ana');
  g.releaseHold('talk');
  assert.equal(g.attending,null);
  assert.equal(g.sim.held.size,0);
  ticks(g,30);
  assert.deepEqual(g.actorCell('ana'),{x:6,y:2});

  const h=new Game(project(),rules);
  h.select('ana');
  h.direct('ana',{x:6,y:2});
  h.holdFor('ana','order');
  ticks(h,10);
  assert.deepEqual(h.actorCell('ana'),{x:1,y:2});
  h.releaseHold('order');
  ticks(h,30);
  assert.deepEqual(h.actorCell('ana'),{x:6,y:2});
});

test('an important alert holds briefly on click, then expires with the card still open',()=>{
  const g=new Game(project(),rules);
  g.direct('ana',{x:6,y:2});
  g.select('ana',true);
  assert.equal(g.attending,'ana');
  assert.equal(g.focus.reason,'alert');
  ticks(g,Math.floor(ALERT_HOLD_SECONDS*1000/TICK_MS)-1);
  assert.equal(g.attending,'ana');
  ticks(g,3);
  assert.equal(g.attending,null);
  assert.equal(g.sim.held.size,0);
  assert.equal(g.focus.card,'ana');
  assert.equal(g.focus.cardVisible,true);
  ticks(g,30);
  assert.deepEqual(g.actorCell('ana'),{x:6,y:2});
});

test('follow mode hides the card; Esc, dragging or clicking the resident brings it back',()=>{
  const f=new ResidentFocus();
  f.select('ana');
  f.toggleFollow('ana');
  assert.equal(f.following,'ana');
  assert.equal(f.cardVisible,false);
  // Esc and dragging the camera both leave through exitFollow.
  assert.equal(f.exitFollow(),true);
  assert.equal(f.cardVisible,true);
  assert.equal(f.exitFollow(),false);
  f.toggleFollow('ana');
  // Clicking the resident being followed leaves follow mode, card back.
  f.select('ana');
  assert.equal(f.following,'');
  assert.equal(f.cardVisible,true);
  // Picking another resident ends following too.
  f.toggleFollow('ana');
  f.select('bia');
  assert.equal(f.following,'');
  assert.equal(f.card,'bia');
  assert.equal(f.cardVisible,true);
  // Toggling follow off on the card itself also brings the card back.
  f.toggleFollow('bia');
  assert.equal(f.cardVisible,false);
  f.toggleFollow('bia');
  assert.equal(f.cardVisible,true);
});

test('closing the card ends selection and following, never a talk hold',()=>{
  const g=new Game(project(),rules);
  g.select('ana',true);
  g.focus.toggleFollow('ana');
  g.closeCard();
  assert.equal(g.focus.card,'');
  assert.equal(g.focus.following,'');
  assert.equal(g.attending,null);
  g.holdFor('ana','talk');
  g.closeCard();
  assert.equal(g.attending,'ana');
  g.releaseHold('talk');
  assert.equal(g.attending,null);
});
