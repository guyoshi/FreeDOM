import test from 'node:test';
import assert from 'node:assert/strict';
import {createWildlife,creatureSchema} from '../packages/core/wildlife.ts';

const width=60,height=60;
const materials=Array.from({length:width*height},(_,i)=>i%width<10?'p:rio':i%width<13?'p:areia':'p:grama');
const map={width,height,materials,packProps:[{pack:'n',prop:'colmeia',x:30,y:30},{pack:'n',prop:'flor',x:33,y:31},{pack:'n',prop:'flor',x:28,y:33},{pack:'n',prop:'arvore',x:40,y:20}]};
const kind=(v:object)=>creatureSchema.parse(v);
const kinds=[kind({id:'abelha',behavior:'hive',near:['n:colmeia'],visits:['n:flor'],density:1,perHome:3,when:'day'}),
  kind({id:'borboleta',behavior:'flit',near:['n:flor'],density:1,when:'day'}),kind({id:'passaro',behavior:'bird',near:['n:arvore'],density:1,when:'day'}),
  kind({id:'peixe',behavior:'swim',ground:'shallow',density:.3,rain:true})];
const state=(time:number,view={x:20,y:20,w:25,h:20},more={})=>({map,view,time,dark:false,raining:false,...more});

test('animals stay where they were after the view goes away and back',()=>{
  const wild=createWildlife(),first=wild.list(kinds,state(12.5));
  assert.equal(first.filter(c=>c.kind==='abelha').length,3);
  wild.list(kinds,state(12.5,{x:0,y:40,w:5,h:5}));
  assert.deepEqual(wild.list(kinds,state(12.5)),first);
  assert.deepEqual(createWildlife().list(kinds,state(12.5)),first,'no memory is needed');
});
test('they move without jumping',()=>{
  const wild=createWildlife();let last=new Map(wild.list(kinds,state(0)).map(c=>[c.key,c]));
  for(let t=1/32;t<60;t+=1/32){
    const now=new Map(wild.list(kinds,state(t)).map(c=>[c.key,c]));
    for(const [key,c] of now){const p=last.get(key)!;assert.ok(Math.hypot(c.x-p.x,c.y-p.y)<.6,`${key} jumped at ${t.toFixed(2)}`);}
    last=now;
  }
});
test('night, rain and distance leave them out',()=>{
  const wild=createWildlife();
  assert.ok(wild.list(kinds,state(1,undefined,{dark:true})).every(c=>c.kind==='peixe'));
  assert.ok(wild.list(kinds,state(1,undefined,{raining:true})).every(c=>c.kind==='peixe'));
  assert.equal(wild.list(kinds.slice(0,3),state(1,{x:0,y:50,w:4,h:4})).length,0);
});
test('a bird flies up when someone comes close and returns to the same place',()=>{
  const wild=createWildlife(),bird=()=>[kinds[2]];
  const at=wild.list(bird(),state(5))[0];
  const near=[{x:at.x-.5,y:at.y-.8}];
  wild.list(bird(),state(5,undefined,{actors:near}));
  assert.ok(wild.list(bird(),state(8,undefined,{actors:[]}))[0].lift>2.5);
  assert.deepEqual(wild.list(bird(),state(20))[0],createWildlife().list(bird(),state(20))[0]);
});

test('a lizard runs from someone and comes back; a felled tree can let animals out',()=>{
  const wild=createWildlife(),lizard=[kind({id:'lagarto',behavior:'bask',near:['n:arvore'],density:1})];
  const at=wild.list(lizard,state(5))[0];
  wild.list(lizard,state(5,undefined,{actors:[{x:at.x-1,y:at.y-.8}]}));
  assert.ok(wild.list(lizard,state(7))[0].x-at.x>1.5);
  assert.deepEqual(wild.list(lizard,state(12))[0],createWildlife().list(lizard,state(12))[0]);
  wild.startle(30,30,['lagarto'],20);
  assert.equal(wild.list(lizard,state(21)).length,2);
  assert.equal(wild.list(lizard,state(25)).length,1);
});

import {hotspots,isWater} from '../packages/core/fishing.ts';
test('fishing places are water by a bank, far apart, the same all day and new the next',()=>{
  const scene={width,height,materials,tiles:materials} as unknown as Parameters<typeof hotspots>[0];
  const today=hotspots(scene,3,4);
  assert.ok(today.length>=2&&today.every(p=>isWater(scene,p)));
  assert.deepEqual(hotspots(scene,3,4),today);
  assert.notDeepEqual(hotspots(scene,4,4),today);
  for(const a of today)for(const b of today)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=14);
});
