import {test} from 'node:test';
import assert from 'node:assert/strict';
import {introFrame,INTRO} from '../packages/studio/intro.ts';
const plan={from:{x:5,y:30},shore:{x:5,y:20},land:{x:5,y:17},walk:{x:6,y:4}};
test('the boat sails in, the newcomer steps ashore and the screen goes black before the camp',()=>{
  assert.equal(introFrame(plan,0).black,1);
  assert.deepEqual(introFrame(plan,INTRO.step).actor,plan.shore);
  assert.deepEqual(introFrame(plan,INTRO.walk).actor,plan.land);
  assert.equal(introFrame(plan,INTRO.camp).camp,true);assert.equal(introFrame(plan,INTRO.camp).black,1);
  assert.equal(introFrame(plan,INTRO.end).black,0);assert.equal(introFrame(plan,INTRO.end).done,true);
});
