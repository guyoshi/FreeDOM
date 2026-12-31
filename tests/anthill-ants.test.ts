import test from 'node:test';
import assert from 'node:assert/strict';
import {anthillAnt} from '../packages/studio/particles.ts';

test('anthill dots walk continuously around the mound, never jumping',()=>{
  for(const big of [true,false]){
    const count=big?14:5,reach=big?.68:.42;
    for(let i=0;i<count;i++){
      let last=anthillAnt(10,20,i,big,0)!;
      assert.ok(last);
      // Half a minute at 60fps: each step is a small walk, never a teleport.
      for(let frame=1;frame<=1800;frame++){
        const ant=anthillAnt(10,20,i,big,frame/60)!;
        const step=Math.hypot(ant.x-last.x,ant.y-last.y);
        assert.ok(step<.01,`ant ${i} jumped ${step} cells in one frame`);
        // It stays around its own mound, inside its short trail.
        const away=Math.hypot(ant.x-10.5,(ant.y-20.72)/.55);
        assert.ok(away<=reach+.03,`ant ${i} wandered ${away} cells away`);
        last=ant;
      }
    }
  }
});

test('each ant keeps its own trail and the storm sends them home smoothly',()=>{
  const spots=new Set(Array.from({length:14},(_,i)=>{
    const ant=anthillAnt(10,20,i,true,3)!;
    return `${ant.x.toFixed(3)},${ant.y.toFixed(3)}`;
  }));
  assert.ok(spots.size>10,'ants are spread around the mound, not stacked');
  assert.deepEqual(anthillAnt(10,20,2,true,3),anthillAnt(10,20,2,true,3),'same ant, same place');
  // Retreating: the dot only moves towards the hole, then it is inside.
  let last=anthillAnt(10,20,2,true,3,0)!;
  for(let step=1;step<=20;step++){
    const ant=anthillAnt(10,20,2,true,3,step/20);
    if(!ant)break;
    assert.ok(Math.hypot(ant.x-last.x,ant.y-last.y)<.1,'no jump on the way in');
    last=ant;
  }
  assert.equal(anthillAnt(10,20,2,true,3,1),null,'all inside before the storm');
});
