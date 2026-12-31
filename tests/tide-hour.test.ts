import test from 'node:test';
import assert from 'node:assert/strict';
import {tideAtHour,tideStepAtHour,tideFishing,TIDE_STEPS} from '../packages/core/wet-sand.ts';

test('tide by game clock: low at midday, high at night, easing both ways',()=>{
  assert.equal(tideAtHour(12),0,'low tide at midday');
  assert.equal(tideAtHour(0),1,'high tide at midnight');
  assert.equal(tideAtHour(23),1);
  assert.equal(tideAtHour(6),1);
  // Descent 9h→11h is gradual (never jumps), rise 13h→15h too.
  const down=[9,9.5,10,10.5,11].map(tideAtHour);
  for(let i=1;i<down.length;i++)assert.ok(down[i]<=down[i-1]+1e-9,'descent is monotonic');
  assert.ok(tideAtHour(10)>0&&tideAtHour(10)<1,'mid-descent is between high and low');
  const up=[13,13.5,14,14.5,15].map(tideAtHour);
  for(let i=1;i<up.length;i++)assert.ok(up[i]>=up[i-1]-1e-9,'rise is monotonic');
  assert.ok(tideAtHour(14)>0&&tideAtHour(14)<1,'mid-rise is between low and high');
  // Steps stay inside the cache range and are 0 at the exact low tide.
  for(const h of [0,4,9,10,11,12,13,14,15,20]){const s=tideStepAtHour(h);assert.ok(s>=0&&s<TIDE_STEPS,`step ${s} at ${h}`);}
  assert.equal(tideStepAtHour(12),0);
});

test('tide fishing: high tide bites better, low tide harder, half tide neutral',()=>{
  assert.deepEqual(tideFishing(1),{chance:.05,wait:.9});
  assert.deepEqual(tideFishing(0),{chance:-.05,wait:1.15});
  assert.deepEqual(tideFishing(.5),{chance:0,wait:1});
});
