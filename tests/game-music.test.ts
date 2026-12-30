import test from 'node:test';
import assert from 'node:assert/strict';
import {fadeGain,playMusic,stopMusic} from '../packages/studio/game-music.ts';

test('crossfade: sobe no começo, desce no fim e mantém a potência',()=>{
  assert.equal(fadeGain(0,120,4),0);
  assert.equal(fadeGain(60,120,4),1);
  assert.ok(Math.abs(fadeGain(2,120,4)**2+fadeGain(118,120,4)**2-1)<1e-9);
});
test('a música recomeça por cima de si mesma antes de acabar',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const made:Fake[]=[];
  class Fake{duration=20;currentTime=0;volume=1;paused=true;ended=false;constructor(){made.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
  Object.assign(globalThis,{Audio:Fake,localStorage:{getItem:()=>null}});
  const track={src:'audio/x.m4a',volume:.6,crossfadeMs:4000};
  playMusic(track);assert.equal(made.length,1);
  made[0].currentTime=17;t.mock.timers.tick(100);
  assert.equal(made.length,2);assert.equal(made[1].paused,false);
  stopMusic();playMusic(track);t.mock.timers.tick(100);assert.equal(made.length,2);
  stopMusic();t.mock.timers.tick(100);assert.ok(made.every(v=>v.paused));
});
test('crossfade zero: uma voz só em loop, sem segunda passada',t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']});
  const made:Fake[]=[];
  class Fake{duration=186;currentTime=0;volume=1;paused=true;ended=false;loop=false;constructor(){made.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
  Object.assign(globalThis,{Audio:Fake,localStorage:{getItem:()=>null}});
  playMusic({src:'audio/x.ogg',volume:.3,crossfadeMs:0});
  assert.equal(made.length,1);assert.equal(made[0].loop,true);assert.equal(made[0].volume,.3);
  made[0].currentTime=185.9;t.mock.timers.tick(1000);
  assert.equal(made.length,1);
  stopMusic();t.mock.timers.tick(100);
});
