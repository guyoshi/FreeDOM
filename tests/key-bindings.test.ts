import test from 'node:test';
import assert from 'node:assert/strict';
import {KEY_ACTIONS,rebind,bindingOf,cleanBindings} from '../packages/core/key-bindings.ts';
import {loadPlayerPrefs} from '../packages/core/player-prefs.ts';

test('every action has its own key and button by default',()=>{
  for(const column of ['key','pad'] as const)assert.equal(new Set(KEY_ACTIONS.map(a=>a[column])).size,KEY_ACTIONS.length);
});
test('taking a button from another action swaps them',()=>{
  const next=rebind({},'next','pad','pad:b0');
  assert.equal(bindingOf(next,'next','pad'),'pad:b0');
  assert.equal(bindingOf(next,'select','pad'),'pad:b5');
});
test('saved bindings survive and junk is dropped',()=>{
  const raw=JSON.stringify({bindings:{speed:{pad:'pad:b11',key:'nope'},ghost:{key:'key:KeyG'}}});
  assert.deepEqual(loadPlayerPrefs({getItem:()=>raw,setItem(){}}).bindings,{speed:{pad:'pad:b11'}});
  assert.deepEqual(cleanBindings(undefined),{});
});
