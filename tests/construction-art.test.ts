import test from 'node:test';import assert from 'node:assert/strict';
import {baseOf,buildingArtProblems,doorOf,withBuilds} from '../packages/core/construction.ts';
import type {Building} from '../packages/core/construction.ts';

/* The four fabrication buildings documented for the island game, at character scale:
   the drawing rises above the plan, only the base row blocks, the door cell in front
   of the middle stays free for the resident who works there. */
const stations:Building[]=[
 {id:'forja',name:'Forja',icon:'⚒️',category:'fabricacao',w:3,h:1,cost:[{item:'pedra',count:15},{item:'barra-ferro',count:5},{item:'carvao',count:5}],hours:2,builders:3,minBuilders:3,pack:'utilidades',prop:'forja'},
 {id:'serraria',name:'Serraria',icon:'🪚',category:'fabricacao',w:4,h:1,cost:[{item:'madeira',count:12},{item:'pedra',count:4}],hours:1.5,builders:1,minBuilders:1,pack:'utilidades',prop:'serraria'},
 {id:'tear',name:'Tear',icon:'🧵',category:'fabricacao',w:3,h:1,cost:[{item:'madeira',count:8},{item:'fibra',count:4}],hours:1,builders:3,minBuilders:3,pack:'utilidades',prop:'tear'},
 {id:'moinho',name:'Moinho',icon:'🌾',category:'fabricacao',w:3,h:1,cost:[{item:'pedra',count:10},{item:'madeira',count:6}],hours:2,builders:2,minBuilders:2,pack:'utilidades',prop:'moinho'}
];
const art=(id:string,w:number,h:number)=>({id,w,h,footprint:{w,h:1},solid:true,collision:'base',interactionType:'tag-'+id});
const packs=[{id:'utilidades',props:[art('forja',3,3),art('serraria',4,3),art('tear',3,3),art('moinho',3,4)]}];
const types=stations.map(s=>({id:'tag-'+s.id}));

test('forja, serraria, tear e moinho: escala, base sólida e porta livre',()=>{
  assert.deepEqual(buildingArtProblems(stations,packs,types),[]);
  for(const def of stations){
    const area={x:10,y:10,w:def.w,h:def.h},base=baseOf(area),door=doorOf(area);
    assert.deepEqual(base,{x:10,y:10,w:def.w,h:1},def.name);
    assert.equal(door.y,11,def.name);
    assert.ok(door.x>=10&&door.x<10+def.w,def.name);
    const map=withBuilds({id:'ilha',blocked:[],packProps:[]} as never,stations,
      [{id:'obra-1',building:def.id,mapId:'ilha',x:10,y:10,progress:1,total:1,paid:true,done:true}]);
    assert.deepEqual(map.blocked,Array.from({length:def.w},(_,i)=>({x:10+i,y:10})),def.name);
    assert.ok(!map.blocked.some(p=>p.x===door.x&&p.y===door.y),def.name+' porta livre');
    assert.deepEqual(map.packProps,[{id:'obra-1',pack:'utilidades',prop:def.prop,x:10+Math.floor(def.w/2),y:10}],def.name);
  }
});

test('arte fora de escala ou sem estação é recusada',()=>{
  const wrong=[{id:'utilidades',props:[{...art('forja',2,2),footprint:{w:2,h:1}}]}];
  assert.match(buildingArtProblems([stations[0]],wrong,types).join(' '),/largura|pegada/);
  const noStation=[{id:'utilidades',props:[{...art('tear',3,3),interactionType:undefined}]}];
  assert.match(buildingArtProblems([stations[2]],noStation,types).join(' '),/tipo de trabalho/);
  assert.match(buildingArtProblems([stations[3]],packs,[]).join(' '),/^$/);
  assert.match(buildingArtProblems([stations[3]],[{id:'utilidades',props:[]}],types).join(' '),/não existe/);
});

test('progressão orgânica: construtores juntos por estação',()=>{
  const min=Object.fromEntries(stations.map(s=>[s.id,s.minBuilders]));
  assert.deepEqual(min,{forja:3,serraria:1,tear:3,moinho:2});
  for(const s of stations)assert.ok((s.minBuilders??1)<=s.builders,s.name);
});
