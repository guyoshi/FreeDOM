import assert from 'node:assert/strict';
import test from 'node:test';
import {handLeft} from '../packages/runtime-phaser/hand.ts';

test('the rest stays in hand after planting, giving or placing one',()=>{
  // Ten strawberry seeds, one planted: nine left, still in hand for the next hole.
  assert.deepEqual(handLeft('semente-morango',{'semente-morango':9}),{item:'semente-morango',amount:1});
  // A chosen amount is handed over again next time, capped at what remains.
  assert.deepEqual(handLeft('morango',{morango:5},3),{item:'morango',amount:3});
  assert.deepEqual(handLeft('morango',{morango:2},3),{item:'morango',amount:2});
});

test('the hand empties on its own when the item runs out',()=>{
  assert.equal(handLeft('semente-morango',{'semente-morango':0}),undefined);
  assert.equal(handLeft('semente-morango',{}),undefined);
});
