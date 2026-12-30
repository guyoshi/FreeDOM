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

test('a bird sits in a crown and flies to another tree now and then',()=>{
  const trees={...map,packProps:[{pack:'n',prop:'arvore',x:40,y:20},{pack:'n',prop:'arvore',x:43,y:22}]},wild=createWildlife(),seen=new Set<number>();
  let last:{x:number;y:number}|undefined;
  for(let t=0;t<200;t+=1/32){
    const c=wild.list([kinds[2]],state(t,undefined,{map:trees}))[0];
    assert.ok(c.lift>1,'stays up');
    if(last)assert.ok(Math.hypot(c.x-last.x,c.y-last.y)<.6);
    last=c;seen.add(Math.round(c.x/3));
  }
  assert.ok(seen.size>1,'visits both');
});

test('frogs live by fresh water and do not come out of dry trees',()=>{
  const frog=[kind({id:'sapo',behavior:'hop',ground:'wet',density:1})],wild=createWildlife();
  assert.ok(wild.list(frog,state(1,{x:0,y:0,w:4,h:4})).length);
  assert.equal(wild.list(frog,state(1,{x:40,y:40,w:4,h:4})).length,0);
  wild.startle(45,45,['sapo'],2);
  assert.equal(wild.list(frog,state(3,{x:40,y:40,w:4,h:4})).length,0);
});

test('some birds stay in the tree when someone walks up, others fly',()=>{
  const trees={...map,packProps:Array.from({length:40},(_,i)=>({pack:'n',prop:'arvore',x:(i%8)*5+2,y:Math.floor(i/8)*9+2}))};
  const wild=createWildlife(),all={x:0,y:0,w:59,h:59},birds=[kinds[2]];
  const before=wild.list(birds,state(5,all,{map:trees}));
  wild.list(birds,state(5,all,{map:trees,actors:before.map(c=>({x:c.x-.5,y:c.y-.8}))}));
  const after=new Map(wild.list(birds,state(8,all,{map:trees,actors:[]})).map(c=>[c.key,c])),calm=createWildlife().list(birds,state(8,all,{map:trees}));
  const flew=calm.filter(c=>after.get(c.key)!.lift-c.lift>2).length;
  assert.ok(flew>5&&flew<35,String(flew));
});
