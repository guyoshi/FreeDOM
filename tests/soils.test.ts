import test from 'node:test';
import assert from 'node:assert/strict';
import {economySchema} from '../packages/core/storage.ts';
import {lies,renewalSchema} from '../packages/core/renewal.ts';

test('a drop lies on one ground or on any of several',()=>{
  assert.ok(lies('a:grama','a:grama'));assert.equal(lies('a:grama','a:areia'),false);
  assert.ok(lies(['a:grama','a:musgo'],'a:musgo'));assert.equal(lies(['a:grama'],undefined),false);
  assert.ok(renewalSchema.parse({drops:[{prop:'a:b',on:['a:grama','a:musgo'],perDay:1,max:1}]}));
  assert.throws(()=>renewalSchema.parse({drops:[{prop:'a:b',on:[],perDay:1,max:1}]}));
});
test('soils name a pack material and the items that grow on it',()=>{
  const soils=economySchema.shape.soils;
  assert.ok(soils.parse([{material:'a:lama',plants:['arroz']},{material:'a:cascalho',plants:[]}]));
  assert.throws(()=>soils.parse([{material:'lama',plants:[]}]));
});
