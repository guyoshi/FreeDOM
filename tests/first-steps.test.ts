import {describe,expect,it} from 'vitest';
import {learnFirstStep,newFirstSteps,nextFirstStep,requestsIntroduced} from '../packages/core/first-steps.ts';
describe('first steps',()=>{
  it('learns in any order, once, and hints only the next unlearnt',()=>{
    const s=newFirstSteps();expect(nextFirstStep(s)?.id).toBe('N01');
    expect(learnFirstStep(s,'N04',2)).toBe(true);expect(learnFirstStep(s,'N04',3)).toBe(false);
    expect(s.learnt.N04).toBe(2);expect(nextFirstStep(s)?.id).toBe('N01');
    for(const id of ['N01','N02','N03','N05','N06','N07','N08'] as const)learnFirstStep(s,id,4);
    expect(nextFirstStep(s)).toBeUndefined();
  });
  it('exchange requests wait for N01-N04',()=>{
    const s=newFirstSteps();expect(requestsIntroduced(s)).toBe(false);
    for(const id of ['N01','N02','N03'] as const)learnFirstStep(s,id,1);
    expect(requestsIntroduced(s)).toBe(false);learnFirstStep(s,'N04',2);
    expect(requestsIntroduced(s)).toBe(true);
  });
});
