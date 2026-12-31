import test from 'node:test';
import assert from 'node:assert/strict';
import {LEAF_BURST_SHARE,leafBurst,natureSpeedFactor,rainSpeedFactor} from '../packages/studio/particles.ts';

test('only about 20% of trees shed leaves at any moment',()=>{
  assert.equal(LEAF_BURST_SHARE,.2);
  for(const clock of [0,3.7,11.2,27.9,64.4]){
    let active=0,total=0;
    for(let y=0;y<100;y++)for(let x=0;x<100;x++){total++;if(leafBurst(x,y,clock)!==null)active++;}
    assert.ok(active/total>.16&&active/total<.24,`${clock}s: ${active}/${total}`);
  }
});

test('a tree sheds in a short burst, then really pauses',()=>{
  for(const [x,y] of [[3,4],[17,29],[58,81],[90,12]] as const){
    let active=0,run=0,pause=0,longestRun=0,longestPause=0;
    for(let step=0;step<2400;step++){
      if(leafBurst(x,y,step/10)!==null){active++;run++;pause=0;longestRun=Math.max(longestRun,run);}
      else{pause++;run=0;longestPause=Math.max(longestPause,pause);}
    }
    assert.ok(active/2400>.18&&active/2400<.22,`${x},${y}: ${active/2400}`);
    assert.ok(longestRun/10<=6,`${x},${y}: burst ${longestRun/10}s`);
    assert.ok(longestPause/10>=13,`${x},${y}: pause ${longestPause/10}s`);
  }
  assert.equal(leafBurst(7,9,12.3),leafBurst(7,9,12.3),'same tree, same moment, same answer');
});

test('nature follows the game speed, damped, and rain only a little',()=>{
  assert.equal(natureSpeedFactor(300),1,'normal speed, nature as before');
  assert.ok(Math.abs(natureSpeedFactor(80)-1.94)<.05,'fast about 1.9x: '+natureSpeedFactor(80));
  assert.ok(Math.abs(natureSpeedFactor(30)-3.16)<.05,'very fast about 3.2x: '+natureSpeedFactor(30));
  assert.equal(natureSpeedFactor(10),3.2,'turbo is capped, never frenetic');
  assert.equal(natureSpeedFactor(1200),.5,'the DEV slow speed slows nature too');
  assert.equal(natureSpeedFactor(30,true),1,'reduced motion and light quality stay calm');
  assert.equal(rainSpeedFactor(300),1);
  assert.ok(rainSpeedFactor(30)>1.4&&rainSpeedFactor(30)<=1.5,'rain falls a little faster, never denser');
  assert.equal(rainSpeedFactor(30,true),1);
});
