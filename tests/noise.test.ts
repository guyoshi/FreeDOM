import {test} from 'node:test';
import assert from 'node:assert/strict';
import {valueNoise,fbm,waterGlint,heatNoise} from '../packages/core/noise.ts';
test('noise is deterministic, bounded and smooth',()=>{
 for(let x=0;x<20;x++)for(let y=0;y<20;y++){
  const n=valueNoise(x*.37,y*.41);
  assert.ok(n>=0&&n<=1);assert.equal(n,valueNoise(x*.37,y*.41));
  assert.ok(Math.abs(valueNoise(x*.37+.01,y*.41)-n)<.05,'no jumps between neighbours');
  const f=fbm(x*.3,y*.3);assert.ok(f>=0&&f<=1);
 }
});
test('water glints are sparse, weak and drift with the phase',()=>{
 let lit=0,total=0,changed=0;
 for(let x=0;x<60;x++)for(let y=0;y<60;y++){
  const g=waterGlint(x,y,0);total++;
  assert.ok(g>=0&&g<=1);
  if(g>0)lit++;
  if(waterGlint(x,y,3)!==g)changed++;
 }
 assert.ok(lit/total<.25,'most water stays plain: '+lit+'/'+total);
 assert.ok(lit>0,'some water catches the light');
 assert.ok(changed>total*.05,'the pattern drifts instead of freezing');
});
test('heat noise stays in -1..1 and moves with time',()=>{
 let moved=0;
 for(let x=0;x<10;x++)for(let y=0;y<10;y++){
  const n=heatNoise(x*.2,y*.2,0);
  assert.ok(n>=-1&&n<=1);
  if(Math.abs(heatNoise(x*.2,y*.2,5)-n)>.05)moved++;
 }
 assert.ok(moved>20);
});
