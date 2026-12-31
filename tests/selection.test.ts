import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
  // Picking her also puts the camera on her, card still open.
  assert.equal(g.focus.following,'ana');
  assert.equal(g.focus.watching,false);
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

test('picking follows with the card open; the follow button only hides the card',()=>{
  const f=new ResidentFocus();
  // Clicking a resident: card opens and the camera follows at once.
  f.select('ana');
  assert.equal(f.following,'ana');
  assert.equal(f.cardVisible,true);
  // The follow button hides the card to watch the routine; still following.
  f.toggleFollow('ana');
  assert.equal(f.following,'ana');
  assert.equal(f.watching,true);
  assert.equal(f.cardVisible,false);
  // Toggling again brings the card back, camera still following.
  f.toggleFollow('ana');
  assert.equal(f.following,'ana');
  assert.equal(f.cardVisible,true);
  // Dragging or panning the camera by hand leaves the follow, card stays.
  assert.equal(f.exitFollow(),true);
  assert.equal(f.following,'');
  assert.equal(f.cardVisible,true);
  assert.equal(f.exitFollow(),false);
  // Clicking the resident being watched brings the card back, still following.
  f.toggleFollow('ana');
  assert.equal(f.cardVisible,false);
  f.select('ana');
  assert.equal(f.following,'ana');
  assert.equal(f.cardVisible,true);
  // Picking another resident moves card and follow to them.
  f.toggleFollow('ana');
  f.select('bia');
  assert.equal(f.following,'bia');
  assert.equal(f.card,'bia');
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

test('clicking outside closes the card: left on empty ground, right anywhere',()=>{
  const hud=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  // Right click reaches back() with only the card open, not just while ordering.
  assert.match(hud,/giving\|\|placing\|\|ordering\|\|host\.selected\(\)\)back\(\)/,'right click closes an open card');
  // Stopping the order choice comes before any follow handling, so one
  // right click stops choosing and closes, keeping the queued tasks.
  const back=hud.slice(hud.indexOf('const back=()=>{'),hud.indexOf('const windowBox'));
  assert.ok(back.indexOf('if(ordering){stopOrdering()')<back.indexOf('host.release()'),'ordering stops first');
  assert.doesNotMatch(back,/follow\.toggle/,'back never just toggles the follow');
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(sim,/A click outside the card closes it, and closing is all it does/,'left click outside closes first');
  assert.match(sim,/if\(single&&!options\.length\)\{hud\?\.stopOrdering\(\)/,'empty ground while choosing tasks exits');
});
