import test from 'node:test';
import assert from 'node:assert/strict';
import {findChance} from '../packages/core/rules.ts';
import {weighJunk} from '../packages/core/fishing.ts';

test('a tool gift raises the chance of each extra find, never above all',()=>{
  assert.equal(findChance(30),30,'sem ferramenta, igual');
  assert.equal(findChance(30,{item:'picareta'}),30,'a ferramenta basica nao muda nada');
  assert.equal(findChance(30,{item:'picareta-cristal',finds:150}),45,'metade a mais');
  assert.equal(findChance(60,{item:'enxada-cristal',finds:150}),90);
  assert.equal(findChance(50,{item:'foice-cristal',finds:160}),80,'fibra em 80% do mato');
  assert.equal(findChance(80,{item:'x',finds:150}),100,'nunca passa de cem');
});

test('junk catches get lighter with the rod, the rest of the table stays as it is',()=>{
  const table=[{item:'bota-velha',weight:4,junk:true as const},{item:'pneu',weight:2,junk:true as const},{item:'robalo',weight:10}];
  assert.deepEqual(weighJunk(table,50)!.map(s=>s.weight),[2,1,10]);
  assert.equal(weighJunk(table,100),table,'sem o dom, a tabela e a mesma');
  assert.equal(weighJunk(table,0)![0].weight,1,'o lixo nunca some da tabela');
  assert.equal(table[0].weight,4,'a tabela original nao muda');
  assert.equal(weighJunk(undefined,50),undefined);
});
