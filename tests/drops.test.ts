import test from 'node:test';
import assert from 'node:assert/strict';
import {cellsNear,renewalSchema} from '../packages/core/renewal.ts';
test('cells near some points stay inside the map and are not repeated',()=>{
  assert.deepEqual([...cellsNear([{x:0,y:0}],1,4,4)].sort((a,b)=>a-b),[0,1,4,5]);
  assert.equal(cellsNear([{x:1,y:1},{x:2,y:1}],1,8,8).size,12);
  assert.equal(cellsNear([],3,8,8).size,0);
});
test('a daily drop may ask for scenery close by and for months, and still works without them',()=>{
  const drop={prop:'wild:cone',on:'land:grass',perDay:2,max:4};
  assert.ok(renewalSchema.safeParse({drops:[drop,{...drop,near:{props:['wild:pine'],radius:1},months:[4,5]}]}).success);
  assert.ok(!renewalSchema.safeParse({drops:[{...drop,near:{props:[],radius:1}}]}).success);
  assert.ok(!renewalSchema.safeParse({drops:[{...drop,months:[0]}]}).success);
});
