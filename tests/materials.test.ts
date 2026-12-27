import test from 'node:test';
import assert from 'node:assert/strict';
import {neighbourMask,underlay} from '../packages/core/tileset-pack.ts';
const map=['water','water','water','water','sand','sand','water','sand','grass'];
const same=(r:string)=>r;
test('outside the map continues the same material',()=>{assert.equal(neighbourMask(Array(4).fill('water'),2,2,0,0),255);});
test('each corner shows the neighbour that touches it',()=>{
  // Water at (1,0): sand only below.
  assert.deepEqual(underlay(map,3,3,1,0,same),['','','sand','sand']);
});
test('a material on a ground shows that ground',()=>{
  assert.deepEqual(underlay(['grass','tall'],2,1,1,0,r=>r==='tall'?'grass':r),Array(4).fill('grass'));
});
test('a cell continues under neighbours that cover it',()=>{
  assert.equal(neighbourMask(['sand','path'],2,1,0,0,(o)=>o==='path'),255);
});
