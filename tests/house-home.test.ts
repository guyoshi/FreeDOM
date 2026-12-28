import {test} from 'node:test';
import assert from 'node:assert/strict';
import {noHouses,actHouse} from '../packages/core/houses.ts';
import type {Wallet} from '../packages/core/houses.ts';
import {doorMotion,DOOR_MS} from '../packages/runtime-phaser/door-motion.ts';
const wallet:Wallet={coins:()=>0,pay(){},material:()=>0,spend(){}};
test('an occupied house keeps its resident; moving leaves the old one empty',()=>{
  const houses=noHouses();
  actHouse(houses,'a',{type:'owner',owner:'lina'},wallet);
  assert.throws(()=>actHouse(houses,'a',{type:'owner',owner:'noah'},wallet),/já tem morador/);
  assert.throws(()=>actHouse(houses,'a',{type:'owner',owner:''},wallet),/já tem morador/);
  actHouse(houses,'b',{type:'owner',owner:'lina'},wallet);
  assert.equal(houses.homes.a.owner,undefined);
  assert.equal(houses.homes.b.owner,'lina');
  actHouse(houses,'a',{type:'owner',owner:'noah'},wallet);
  assert.equal(houses.homes.a.owner,'noah');
});
test('the door opens, the resident crosses it and it closes',()=>{
  assert.equal(doorMotion(true,0).frame,0);
  assert.equal(doorMotion(true,200).frame,1);
  assert.equal(doorMotion(true,500).frame,2);
  assert.equal(doorMotion(true,DOOR_MS).frame,0);
  assert.equal(doorMotion(true,DOOR_MS).alpha,0);
  assert.equal(doorMotion(false,DOOR_MS).alpha,1);
});
