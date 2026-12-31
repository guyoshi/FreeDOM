import test from 'node:test';
import assert from 'node:assert/strict';
import {DRIP_SHARE,dripsAfterRain,FIREFLY,fireflyGlowStep,NEST_SIZE} from '../packages/studio/particles.ts';
import {puddleCell} from '../packages/core/weather.ts';
import {readFileSync} from 'node:fs';

test('about 40% of trees drip after rain, the same ones every time',()=>{
  let dripping=0,total=0;
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){total++;if(dripsAfterRain(x,y))dripping++;}
  assert.equal(DRIP_SHARE,.4);
  assert.ok(dripping/total>.35&&dripping/total<.45,`${dripping}/${total}`);
  assert.equal(dripsAfterRain(7,9),dripsAfterRain(7,9));
});

test('rain rings stay on water and puddles, never screen-wide on land',()=>{
  const sky=readFileSync(new URL('../packages/runtime-phaser/stage-fx.ts',import.meta.url),'utf8');
  assert.ok(!sky.includes('rain-splash'));
  let puddles=0;for(let y=0;y<100;y++)for(let x=0;x<100;x++)if(puddleCell(x,y))puddles++;
  assert.ok(puddles>100&&puddles<300,`${puddles}`);assert.equal(puddleCell(3,4),puddleCell(3,4));
});

test('fireflies are green, wait for the rain to leave the screen, and live in a GPU layer',()=>{
  assert.deepEqual(FIREFLY,{outer:'#1fe35c',mid:'#5cff78',core:'#dcffe4'});
  assert.equal(fireflyGlowStep(1,true,'storm',0,1)<1,true);
  assert.equal(fireflyGlowStep(0,true,'clear',2,1),0);
  assert.ok(fireflyGlowStep(0,true,'clear',3,1)>0);
  assert.equal(fireflyGlowStep(0,0,'clear',10,10),0,'twilight level keeps fireflies out');
  assert.equal(fireflyGlowStep(0,.4,'clear',10,10),.4,'a partly closed night only partly lights them');
  const stage=readFileSync(new URL('../packages/runtime-phaser/stage-fx.ts',import.meta.url),'utf8');
  const particles=readFileSync(new URL('../packages/studio/particles.ts',import.meta.url),'utf8');
  assert.ok(stage.includes('spriteGPULayer'));
  assert.ok(particles.includes("pen.ambient('fireflies'"));
  assert.ok(particles.includes("pen.ambient('pollen'"));
  assert.ok(!particles.includes('#d9ff6b'));
});

test('nests in the crown are drawn a little bigger',()=>{
  assert.ok(NEST_SIZE>.7&&NEST_SIZE<=1,String(NEST_SIZE));
  const particles=readFileSync(new URL('../packages/studio/particles.ts',import.meta.url),'utf8');
  assert.ok(particles.includes('t*NEST_SIZE,t*NEST_SIZE'),'the nest draw uses the bigger size');
});
