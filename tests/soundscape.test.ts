import test from 'node:test';
import assert from 'node:assert/strict';
import {nightAmount,soundscape} from '../packages/core/soundscape.ts';
import {sunShadow} from '../packages/core/lighting.ts';
import {muffleCutoff} from '../packages/studio/muffled-audio.ts';

const sun={dawn:5.5,dusk:21},none={sea:0,river:0,fire:0,waterfall:0};
test('day turns into night across dusk and back at dawn',()=>{
  assert.equal(nightAmount(12,sun),0);assert.equal(nightAmount(23,sun),1);assert.equal(nightAmount(2,sun),1);
  assert.equal(nightAmount(21,sun),.5);assert.equal(nightAmount(5.5,sun),.5);
});
test('at night the music is off and the crickets sing, quieter under rain',()=>{
  assert.deepEqual(soundscape(1,false,none),{music:0,crickets:1,nature:0,...none});
  assert.equal(soundscape(1,true,none).crickets,.25);
  assert.equal(soundscape(0,false,none).music,1);
  assert.equal(soundscape(0,false,none).nature,1);
  assert.equal(soundscape(0,true,none).nature,.3);
});
test('shadows point west in the morning and east in the evening',()=>{
  assert.ok(sunShadow(7,sun).dx<0);assert.ok(sunShadow(20,sun).dx>0);assert.ok(sunShadow(13.25,sun).length<1.1);assert.equal(sunShadow(1,sun).dx,0);
});
test('inside, the music drops right down and the outside is shut out',()=>{
  assert.deepEqual(soundscape(0,true,{sea:1,river:1,fire:1,waterfall:1},true),{music:.22,crickets:0,nature:0,sea:0,river:0,fire:0,waterfall:0});
  assert.equal(soundscape(0,false,{...none,waterfall:.8}).waterfall,.8);
});

test('muffling is a low-pass slide: pause and indoors lose the bright top',()=>{
  assert.equal(muffleCutoff(1),18000);
  assert.ok(muffleCutoff(.25)>700&&muffleCutoff(.25)<1100,'pause near 900 Hz');
  assert.ok(muffleCutoff(.18)<muffleCutoff(.25),'inside a house is duller than pause');
  assert.ok(muffleCutoff(.12)<muffleCutoff(.18),'pause inside is dullest');
  assert.equal(muffleCutoff(0),320);assert.equal(muffleCutoff(2),18000);
});
