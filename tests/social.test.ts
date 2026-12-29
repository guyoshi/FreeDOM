import test from 'node:test';
import assert from 'node:assert/strict';
import {BONDS,withBond,bondKey,tasteOf} from '../packages/core/social.ts';

test('bonds are mutual, inverse or one-sided',()=>{
  assert.equal(withBond({},'a','b','amigo')[bondKey('b','a')],'amigo');
  assert.equal(withBond({},'a','b','mentor')[bondKey('b','a')],'aprendiz');
  assert.equal(withBond({},'a','b','paixonite')[bondKey('b','a')],undefined);
  assert.equal(new Set(BONDS.map(b=>b.id)).size,BONDS.length);
});
