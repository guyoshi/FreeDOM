import test from 'node:test';
import assert from 'node:assert/strict';
import {startGlide,jumps,glide} from '../packages/studio/motion.ts';

test('drawing keeps up with a character that walks faster than its pace, without jumping',()=>{
  const at=startGlide(0,0,'m');let x=0,y=0,frame=0;
  // Ordered walking: a diagonal cell every 300 or 600 ms, drawn with a 600 ms step.
  for(let tick=0;tick<400;tick++){
    if([1,0,1,0,1][tick%5]){x++;y++;}
    for(let i=0;i<18;i++,frame++){
      assert.equal(jumps(at,x,y,'m'),false,'snap at frame '+frame);
      const before={x:at.x,y:at.y};glide(at,x,y,1/60,600);
      assert.ok(Math.hypot(at.x-before.x,at.y-before.y)<.2);
    }
    assert.ok(Math.hypot(x-at.x,y-at.y)<2.5);
  }
});
