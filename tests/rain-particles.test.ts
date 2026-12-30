import test from 'node:test';
import assert from 'node:assert/strict';
import {DRIP_SHARE,dripsAfterRain} from '../packages/studio/particles.ts';

test('about 40% of trees drip after rain, the same ones every time',()=>{
  let dripping=0,total=0;
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){total++;if(dripsAfterRain(x,y))dripping++;}
  assert.equal(DRIP_SHARE,.4);
  assert.ok(dripping/total>.35&&dripping/total<.45,`${dripping}/${total}`);
  assert.equal(dripsAfterRain(7,9),dripsAfterRain(7,9));
});
