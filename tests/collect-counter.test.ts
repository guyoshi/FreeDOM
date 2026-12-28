import test from 'node:test';
import assert from 'node:assert/strict';
import {createCounter,LINE_LIFE} from '../packages/core/collect-counter.ts';

test('pickup lines add up while visible, reorder by last change and start over once gone',()=>{
  const c=createCounter(),show=(now:number)=>c.lines('a',now).map(l=>l.item+'+'+l.count);
  c.add('a','madeira',2,0);c.add('a','madeira',1,500);assert.deepEqual(show(500),['madeira+3']);
  c.add('a','maca',1,900);assert.deepEqual(show(900),['madeira+3','maca+1']);
  c.add('a','madeira',1,1300);assert.deepEqual(show(1300),['maca+1','madeira+4']);
  c.add('a','madeira',1,1300+LINE_LIFE);assert.deepEqual(show(1300+LINE_LIFE),['madeira+1']);
});
