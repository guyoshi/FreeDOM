import test from 'node:test';
import assert from 'node:assert/strict';
import {barNeed,earn,levelOfTrade,newTraining,pour,tradeView,walkBoost} from '../packages/core/training.ts';

test('a full bar gives 100 points and the next one asks for more',()=>{
  const t=newTraining();
  assert.equal(earn(t,'colher',70),0,'first time counts double: 140 of 150');
  assert.equal(earn(t,'colher',10),1);
  assert.equal(t.points,100);assert.equal(barNeed(t.bars),180);
});
test('a level asks for points and for practice, and a talent gives the first one',()=>{
  const t=newTraining();t.points=300;
  assert.equal(levelOfTrade(t,'lenhador','lenhador'),1);
  assert.equal(pour(t,'lenhador',999,'lenhador'),150,'only up to the next level');
  assert.equal(levelOfTrade(t,'lenhador','lenhador'),1);
  assert.equal(tradeView(t,'lenhador','lenhador').missing,20);
  t.done.lenhador=20;
  assert.equal(levelOfTrade(t,'lenhador','lenhador'),2);
  assert.equal(pour(t,'pesca',999),100);assert.equal(t.points,50);
});
test('walking levels make a resident up to 30% faster',()=>{
  assert.equal(walkBoost(0),1);assert.ok(Math.abs(walkBoost(5)-1.3)<1e-9);
});
