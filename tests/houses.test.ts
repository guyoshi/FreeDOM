import test from 'node:test';
import assert from 'node:assert/strict';
import {actHouse,buyHouseItem,dropHouse,noHouses,newHouse,placeProblem,solidDecor,housesSchema,doorInside} from '../packages/core/houses.ts';
import type {Wallet} from '../packages/core/houses.ts';

const wallet=(coins=1000,materials:Record<string,number>={madeira:50,pedra:50}):Wallet&{left:()=>number}=>({
  coins:()=>coins,pay:n=>{coins-=n;},material:i=>materials[i]??0,spend:(i,n)=>{materials[i]-=n;},left:()=>coins});

test('a model is bought once and then serves every house',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'choose',part:'door',id:'arco'},w);actHouse(h,'b',{type:'choose',part:'door',id:'arco'},w);
  assert.equal(w.left(),960);assert.equal(h.homes.b.door,'arco');
});
test('without money or material nothing changes',()=>{
  const h=noHouses();
  assert.throws(()=>actHouse(h,'a',{type:'choose',part:'wall',id:'pedra'},wallet(0,{})),/Faltam 8 de pedra/);
  assert.deepEqual(h.homes,{});
});
test('the door stays free and some furniture needs the wall',()=>{
  const house=newHouse();
  assert.equal(placeProblem(house,'vaso',3,3),'A porta precisa ficar livre.');
  assert.equal(placeProblem(house,'vaso',2,1),'Aqui é a casa.');
  assert.equal(placeProblem(house,'vaso',0,0),'');
  assert.equal(placeProblem(house,'fogao',0,2),'Tem que encostar na parede.');
  assert.equal(placeProblem(house,'fogao',0,1),'');
  assert.equal(placeProblem(house,'quadro',0,1),'Só na parede.');
  const door=doorInside(1);assert.equal(placeProblem(house,'bau',door.x,door.y),'A porta precisa ficar livre.');
});
test('each level has a limit of yard items and a removed one is kept',()=>{
  const h=noHouses(),w=wallet();
  assert.throws(()=>actHouse(h,'a',{type:'place',item:'vaso',x:0,y:0},w),/Compre na Loja/);
  for(let n=0;n<6;n++)buyHouseItem(h,'vaso',w);
  for(let y=0;y<5;y++)actHouse(h,'a',{type:'place',item:'vaso',x:0,y},w);
  assert.throws(()=>actHouse(h,'a',{type:'place',item:'vaso',x:5,y:0},w),/Limite/);
  assert.equal(solidDecor(h.homes.a).length,5);
  actHouse(h,'a',{type:'remove',inside:false,x:0,y:0},w);assert.equal(h.stock.vaso,2);
  actHouse(h,'a',{type:'upgrade'},w);assert.equal(h.homes.a.level,2);
  assert.deepEqual(housesSchema.parse(structuredClone(h)),h);
});
test('a resident has only one house',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'owner',owner:'lina'},w);
  assert.throws(()=>actHouse(h,'b',{type:'owner',owner:'lina'},w),/já tem casa/);
  assert.equal(h.homes.a.owner,'lina');assert.equal(h.homes.b,undefined);
});
test('a demolished house gives its things back and frees the resident',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'owner',owner:'lina'},w);actHouse(h,'a',{type:'place',item:'bau',x:0,y:1},w);
  dropHouse(h,'a');assert.equal(h.stock.bau,1);assert.deepEqual(h.homes,{});
  actHouse(h,'b',{type:'owner',owner:'lina'},w);
});
