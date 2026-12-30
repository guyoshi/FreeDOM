import test from 'node:test';
import assert from 'node:assert/strict';
import {actHouse,houseCatalog,newHouse,noHouses,houseRulesSchema} from '../packages/core/houses.ts';

const wallet=(opts:{coins?:number;mats?:Record<string,number>;knows?:(item:string)=>boolean;heart?:(resident:string)=>number}={})=>{
  let coins=opts.coins??0;const mats={...(opts.mats??{})};
  return {coins:()=>coins,pay:(n:number)=>{coins-=n;},material:(item:string)=>mats[item]??0,spend:(item:string,n:number)=>{mats[item]=(mats[item]??0)-n;},
    knows:opts.knows,heart:opts.heart};
};

test('a house model made of a material only opens once the player has got that material',()=>{
  const catalog=houseCatalog(houseRulesSchema.parse({models:{wall:[{id:'tijolo',name:'Tijolo'}]},materials:{'wall:tijolo':{item:'tijolo',count:8}}})),houses=noHouses();
  houses.homes.casa={...newHouse()};
  assert.throws(()=>actHouse(houses,'casa',{type:'choose',part:'wall',id:'tijolo'},wallet({mats:{tijolo:8},knows:()=>false}),catalog),/Ainda não conseguiu tijolo/);
  assert.equal(houses.homes.casa.wall,'madeira','nada mudou');
  actHouse(houses,'casa',{type:'choose',part:'wall',id:'tijolo'},wallet({mats:{tijolo:8},knows:item=>item==='tijolo'}),catalog);
  assert.equal(houses.homes.casa.wall,'tijolo');
});

test('the third level of a house asks for the trust of who lives there',()=>{
  const catalog=houseCatalog(houseRulesSchema.parse({upgrades:[{coins:0},{coins:900,uses:{item:'madeira',count:2},trust:3}]})),houses=noHouses();
  houses.homes.casa={...newHouse(),level:2};
  assert.throws(()=>actHouse(houses,'casa',{type:'upgrade'},wallet({coins:900,mats:{madeira:2},heart:()=>5}),catalog),/precisa de um morador/);
  houses.homes.casa.owner='mira';
  assert.throws(()=>actHouse(houses,'casa',{type:'upgrade'},wallet({coins:900,mats:{madeira:2},heart:()=>2}),catalog),/Falta amizade: 2 de 3/);
  assert.equal(houses.homes.casa.level,2,'o nivel nao subiu');
  actHouse(houses,'casa',{type:'upgrade'},wallet({coins:900,mats:{madeira:2},heart:()=>3}),catalog);
  assert.equal(houses.homes.casa.level,3,'com tres coracoes a casa melhora');
});
