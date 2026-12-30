import test from 'node:test';
import assert from 'node:assert/strict';
import {learnFirstStep,learnFirstStepPart,newFirstSteps,nextFirstStep,requestsIntroduced} from '../packages/core/first-steps.ts';

test('first steps learn in any order, once, and hint only the next unlearnt',()=>{
  const s=newFirstSteps();assert.equal(nextFirstStep(s)?.id,'N01');
  assert.equal(learnFirstStep(s,'N04',2),true);assert.equal(learnFirstStep(s,'N04',3),false);
  assert.equal(s.learnt.N04,2);assert.equal(nextFirstStep(s)?.id,'N01');
  for(const id of ['N01','N02','N03','N05','N06','N07','N08'] as const)learnFirstStep(s,id,4);
  assert.equal(nextFirstStep(s),undefined);
});
test('exchange requests wait for N01-N04',()=>{
  const s=newFirstSteps();assert.equal(requestsIntroduced(s),false);
  for(const id of ['N01','N02','N03'] as const)learnFirstStep(s,id,1);
  assert.equal(requestsIntroduced(s),false);learnFirstStep(s,'N04',2);
  assert.equal(requestsIntroduced(s),true);
});
test('N05, N06 and N08 need every part, in any order',()=>{
  const s=newFirstSteps();
  learnFirstStepPart(s,'madeAtBench',1);assert.equal(s.learnt.N05,undefined,'making before the bench is only half');
  learnFirstStepPart(s,'bench',1);assert.equal(s.learnt.N05,1);
  learnFirstStepPart(s,'cropHarvest',2);learnFirstStepPart(s,'cropPlant',2);
  assert.equal(s.learnt.N06,undefined,'planted and harvested without water is not the whole discovery');
  learnFirstStepPart(s,'cropWater',3);assert.equal(s.learnt.N06,3);
  learnFirstStepPart(s,'houseSeen',3);assert.equal(s.learnt.N08,undefined);
  learnFirstStepPart(s,'houseDone',4);assert.equal(s.learnt.N08,4);
  assert.equal(learnFirstStepPart(s,'houseDone',5),false,'parts never repeat');
});
