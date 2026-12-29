import assert from 'node:assert/strict';
import test from 'node:test';
import {placementSchema,stageWaitTicks} from '../packages/core/placements.ts';

// The default day is 24 real minutes at normal speed: 4800 ticks of 300 ms.
const DAY=4800;
test('a plant wait can be paced in game days instead of raw ticks',()=>{
  assert.equal(stageWaitTicks({waitDays:2},DAY),9600);
  assert.equal(stageWaitTicks({waitDays:.5},DAY),2400);
  assert.equal(stageWaitTicks({waitDays:0},DAY),0);
  assert.equal(stageWaitTicks({waitTicks:100,waitDays:2},DAY),100,'waitTicks still wins');
  assert.equal(stageWaitTicks({},DAY),undefined);
  const parsed=placementSchema.parse({stages:[{pack:'p',prop:'muda',objectType:'horta',advanceOn:'regar',waitDays:2},{pack:'p',prop:'adulta'}]});
  assert.equal(parsed.stages[0].waitDays,2);
});
