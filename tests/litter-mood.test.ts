import test from 'node:test';
import assert from 'node:assert/strict';
import {stepMood} from '../packages/core/mood.ts';

test('rubbish on the ground near a resident lowers the mood',()=>{
  const base={day:1,hour:8,asleep:false,free:true,talent:false,wet:false,storm:false,sheltered:true,byFire:false,rain:-50};
  const clean=stepMood({},base);
  const dirty=stepMood({}, { ...base, litter:-50 });
  assert.equal(dirty.shift, clean.shift-50);
  assert.equal(dirty.causes.includes('litter'), true);
  assert.equal(clean.causes.includes('litter'), false);
});
