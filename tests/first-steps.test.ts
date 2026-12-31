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

import {discoveryHint} from '../packages/core/first-steps.ts';
import {milestonesSchema,onSale,newMilestones,advance} from '../packages/core/milestones.ts';
test('organic guidance follows actual stock and skips a planned or finished bench',()=>{
 const s=newFirstSteps(),c={wood:'wood',stone:'stone',woodHave:0,stoneHave:0,woodNeed:8,stoneNeed:4,bagReady:false,benchPlanned:false,benchReady:false,seed:true,sellable:true};
 assert.equal(discoveryHint(s,c)?.kind,'select');learnFirstStep(s,'N01',1);assert.equal(discoveryHint(s,c)?.item,'wood');
 learnFirstStep(s,'N02',1);c.woodHave=8;assert.equal(discoveryHint(s,c)?.item,'stone');c.stoneHave=4;assert.equal(discoveryHint(s,c)?.kind,'bag');c.bagReady=true;assert.equal(discoveryHint(s,c)?.kind,'build');
 c.benchPlanned=true;assert.equal(discoveryHint(s,c),undefined);c.benchReady=true;assert.equal(discoveryHint(s,c)?.kind,'craft');learnFirstStepPart(s,'madeAtBench',1);assert.equal(discoveryHint(s,c)?.kind,'plant');learnFirstStepPart(s,'cropPlant',1);assert.equal(discoveryHint(s,c)?.kind,'sell');learnFirstStepPart(s,'sold',1);assert.equal(discoveryHint(s,c),undefined);
});
test('day, hour, milestone and weather combine; testing bypass is explicit',()=>{
 const rules=milestonesSchema.parse({open:false,list:[{name:'Start'},{name:'Next',day:2,required:[{kind:'built',of:'bench',label:'Bench',count:1}]}],offers:{seed:2},when:{seed:{fromDay:2,hours:[22,6],seasons:['spring'],rain:true}}}),s=newMilestones();
 const moment={day:2,hour:23,season:'spring',night:true,rain:false};assert.equal(onSale(rules,s,'seed',moment),false);assert.deepEqual(advance(rules,s,()=>1,1),[]);assert.deepEqual(advance(rules,s,()=>1,2),['Next']);assert.equal(onSale(rules,s,'seed',moment),true);assert.equal(onSale(rules,s,'seed',{...moment,day:1,rain:true}),false);assert.equal(onSale(rules,s,'seed',{...moment,hour:10,rain:true}),false);assert.equal(onSale(rules,s,'seed',{...moment,season:'summer',rain:true}),true);s.open=true;assert.equal(onSale(rules,s,'seed',{...moment,day:1,hour:10}),true);
});
