import test from 'node:test';
import assert from 'node:assert/strict';
import {tideAtHour,tideStepAtHour,tideFishing,TIDE_STEPS} from '../packages/core/wet-sand.ts';

test('tide by game clock: high morning and night, low in the afternoon, easing both ways',()=>{
  assert.equal(tideAtHour(6),1,'high tide in the morning');
  assert.equal(tideAtHour(9),1);
  assert.equal(tideAtHour(0),1,'high tide at night');
  assert.equal(tideAtHour(20),1);
  assert.equal(tideAtHour(14),0,'low tide in the afternoon');
  assert.equal(tideAtHour(15),0);
  // Descent 11h→13h is gradual (never jumps), rise 16h→18h too.
  const down=[11,11.5,12,12.5,13].map(tideAtHour);
  for(let i=1;i<down.length;i++)assert.ok(down[i]<=down[i-1]+1e-9,'descent is monotonic');
  assert.ok(tideAtHour(12)>0&&tideAtHour(12)<1,'mid-descent is between high and low');
  const up=[16,16.5,17,17.5,18].map(tideAtHour);
  for(let i=1;i<up.length;i++)assert.ok(up[i]>=up[i-1]-1e-9,'rise is monotonic');
  assert.ok(tideAtHour(17)>0&&tideAtHour(17)<1,'mid-rise is between low and high');
  // Steps stay inside the cache range and are 0 at the exact low tide.
  for(const h of [0,4,6,9,11,12,13,14,16,17,18,20]){const s=tideStepAtHour(h);assert.ok(s>=0&&s<TIDE_STEPS,`step ${s} at ${h}`);}
  assert.equal(tideStepAtHour(14),0);
});

test('tide fishing: high tide bites better, low tide harder, half tide neutral',()=>{
  assert.deepEqual(tideFishing(1),{chance:.05,wait:.9});
  assert.deepEqual(tideFishing(0),{chance:-.05,wait:1.15});
  assert.deepEqual(tideFishing(.5),{chance:0,wait:1});
});
