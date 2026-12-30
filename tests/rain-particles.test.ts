import test from 'node:test';
import assert from 'node:assert/strict';
import {DRIP_SHARE,FIREFLY,dripsAfterRain,fireflyGlowStep} from '../packages/studio/particles.ts';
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

test('fireflies stay out of the rain and glow green',()=>{
  // Rain and storm drive the light to zero; daylight too.
  assert.equal(fireflyGlowStep(1,true,'rain',0,1),0);
  assert.equal(fireflyGlowStep(1,true,'storm',0,1),0);
  assert.equal(fireflyGlowStep(1,false,'clear',99,1),0);
  // Just after the sky clears the rain is still fading on screen: no fireflies yet.
  assert.equal(fireflyGlowStep(0,true,'clear',2.9,1),0);
  // Once dry, they fade in instead of popping, reaching full light.
  let light=0;for(let i=0;i<40;i++)light=fireflyGlowStep(light,true,'clear',3+i*.05,.05);
  assert.equal(light,1);
  // Green means the green channel wins in every layer, never the old yellow.
  for(const color of Object.values(FIREFLY)){
    const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    assert.ok(g>r&&g>=b,`${color} is not green`);
  }
});
