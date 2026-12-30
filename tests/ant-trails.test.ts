import test from 'node:test';
import assert from 'node:assert/strict';
import {natureSchema,newNature,antTrails,claimAntTrail,type Piece} from '../packages/core/nature.ts';

const createRules=(goldenPercent=8,radius=12)=>natureSchema.parse({
  pack:'natureza',nests:{trees:['ilha:arvore'],percent:3},
  hives:{trees:['ilha:arvore'],count:1,picks:3,respawnDays:3},
  anthills:{count:3,on:'ilha:grama',smallDays:7,bigDays:5,respawnDays:2,
    trail:{radius,goldenPercent,baitItem:'isca',goldenItem:'fruta-dourada'}}
});
const anthills:Piece[]=[
  {id:'a',pack:'natureza',prop:'formiga-g',x:10,y:10},
  {id:'b',pack:'natureza',prop:'formiga-g',x:14,y:10},
  {id:'c',pack:'natureza',prop:'formiga-g-iscas',x:17,y:10}
];

test('only empty big anthills lead to nearby trees, without duplicating a tree',()=>{
  const state=newNature();state.day=3;
  const trails=antTrails('seed',createRules(),state,anthills,[
    {id:'t1',x:12,y:10},{id:'t2',x:16,y:10},{id:'far',x:90,y:90}
  ]);
  assert.equal(trails.length,2);
  assert.deepEqual(trails.map(t=>t.tree),['t1','t2']);
  assert.ok(trails.every(t=>!t.golden||typeof t.golden==='boolean'));
});

test('no nearby tree means no trail or invented fruit',()=>{
  const state=newNature();state.day=3;
  assert.deepEqual(antTrails('seed',createRules(),state,anthills,[{id:'far',x:90,y:90}]),[]);
});

test('golden fruit is rare by setting; claims survive serialization',()=>{
  const state=newNature();state.day=5;
  const all=antTrails('seed',createRules(100),state,anthills,[{id:'t1',x:11,y:10}]);
  assert.equal(all.length,1);assert.equal(all[0].golden,true);
  claimAntTrail(state,all[0]);
  const saved=JSON.parse(JSON.stringify(state));
  assert.deepEqual(antTrails('seed',createRules(100),saved,anthills,[{id:'t1',x:11,y:10}]),[]);
  saved.day=6;
  assert.equal(antTrails('seed',createRules(0),saved,anthills,[{id:'t1',x:11,y:10}])[0].golden,false);
});

test('without trail settings the engine adds no island-specific behaviour',()=>{
  const rules=createRules();
  delete rules.anthills.trail;
  const state=newNature();state.day=1;
  assert.deepEqual(antTrails('seed',rules,state,anthills,[{id:'t1',x:11,y:10}]),[]);
});
