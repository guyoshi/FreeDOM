import test from 'node:test';
import assert from 'node:assert/strict';
import {TASK_SLOTS,residentTaskSlots,taskSlotsSchema} from '../packages/core/duties.ts';

const rules=taskSlotsSchema.parse({base:1,buildings:[{building:'bancada',slots:3}],milestone:{from:3,slots:3},continuous:{building:'bancada'}});
const none=new Set<string>();
test('task spaces: a project without rules keeps the full queue; with rules it starts small',()=>{
  assert.equal(residentTaskSlots(undefined,{done:none,reached:1}),TASK_SLOTS);
  assert.equal(residentTaskSlots(rules,{done:none,reached:1}),1);
});
test('task spaces: the finished building opens the second task and the milestone opens the third',()=>{
  assert.equal(residentTaskSlots(rules,{done:new Set(['bancada']),reached:1}),3);
  assert.equal(residentTaskSlots(rules,{done:none,reached:3}),3);
  assert.equal(residentTaskSlots(rules,{done:none,reached:2}),1);
});
test('task spaces: individual abilities add on top and testing shows the full queue',()=>{
  assert.equal(residentTaskSlots(rules,{done:none,reached:1,bonus:1}),2);
  assert.equal(residentTaskSlots(rules,{done:new Set(['bancada']),reached:3,bonus:1}),4);
  assert.equal(residentTaskSlots(rules,{done:none,reached:1,bonus:1,open:true}),TASK_SLOTS+1);
});
test('task spaces: a milestone shown as soon does not open the queue yet',()=>{
  assert.equal(residentTaskSlots(rules,{done:none,reached:3,soon:n=>n===3}),1);
});
