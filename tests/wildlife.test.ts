import test from 'node:test';
import assert from 'node:assert/strict';
import {BIRD_COLORS,BIRD_COLOR_SHARE,BUTTERFLY_COLORS,createWildlife,creatureSchema,recolorBirdPixels,recolorCritterPixels} from '../packages/core/wildlife.ts';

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

const beach={width,height,materials:Array.from({length:width*height},(_,i)=>i%width<8?'p:agua':'p:areia'),
  packProps:[{pack:'n',prop:'praia',x:12,y:30},{pack:'n',prop:'colmeia',x:30,y:30},
    ...Array.from({length:24},(_,i)=>({pack:'n',prop:'flor',x:24+(i%6)*3,y:24+Math.floor(i/6)*4}))]};
const beachState=(time:number,more={})=>({map:beach,view:{x:0,y:10,w:50,h:40},time,dark:false,raining:false,...more});

test('butterflies keep their own strong colours, varied by home and configurable',()=>{
  const wild=createWildlife(),flies=[kind({id:'borboleta',behavior:'flit',near:['n:flor'],density:1,when:'day'})];
  const first=wild.list(flies,beachState(3));
  assert.ok(new Set(first.map(c=>c.colors?.wing)).size>=6,'varied colours');
  assert.ok(new Set(first.map(c=>c.colors?.pattern)).size>=3,'varied patterns');
  const later=new Map(wild.list(flies,beachState(47)).map(c=>[c.key,c.colors]));
  for(const c of first)assert.deepEqual(later.get(c.key),c.colors,'same butterfly, same colours');
  const custom=wild.list([kind({id:'borboleta',behavior:'flit',near:['n:flor'],density:1,
    colors:[{wing:'#112233',accent:'#ffcc00',pattern:'spots'}]})],beachState(3));
  assert.ok(custom.every(c=>c.colors?.wing==='#112233'&&c.colors?.pattern==='spots'),'configured palette respected');
  const bees=wild.list([kind({id:'abelha',behavior:'hive',near:['n:colmeia'],density:1})],beachState(3));
  assert.ok(bees.every(c=>c.colors===undefined),'no colours where none are configured');
  // The default palette is saturated, not pastel: every wing has a strong channel spread.
  for(const scheme of BUTTERFLY_COLORS){
    const rgb=[1,3,5].map(at=>parseInt(scheme.wing.slice(at,at+2),16));
    assert.ok(Math.max(...rgb)-Math.min(...rgb)>=90||Math.min(...rgb)>=200,scheme.wing+' is strong');
  }
});

test('repainting a butterfly changes the wing colour itself, keeping outline and alpha',()=>{
  // 8x8 frame: pale pink wing, dark outline pixel, transparent pixel.
  const px=new Uint8ClampedArray(8*8*4);
  for(let i=0;i<8*8;i++){px.set([240,200,210,255],i*4);}
  px.set([20,16,24,255],0);px.set([0,0,0,0],4);
  const out=recolorCritterPixels(px,8,8,{wing:'#1e6ff2',accent:'#7ee7ff',pattern:'edge'});
  assert.deepEqual([...out.slice(0,4)],[20,16,24,255],'outline stays dark');
  assert.equal(out[7],0,'transparent stays transparent');
  const centre=(4*8+4)*4;
  assert.ok(out[centre+2]>180&&out[centre]<90,'wing is really blue now, not pink under a tint');
  const edge=(4*8+7)*4;
  assert.ok(out[edge+1]>180,'edge pattern paints the accent colour');
  const spots=recolorCritterPixels(px,8,8,{wing:'#ff7a1a',accent:'#2b1a12',pattern:'spots'});
  assert.ok([...spots].some((v,i)=>i%4===0&&v<70),'spots appear in the accent colour');
});

test('bees keep their own timetable and visit different flowers',()=>{
  const wild=createWildlife(),bees=[kind({id:'abelha',behavior:'hive',near:['n:colmeia'],visits:['n:flor'],density:1,perHome:3,when:'day'})];
  const rests=new Set<string>();let apart=0,samples=0;
  for(let t=0;t<180;t+=.25){
    const now=wild.list(bees,beachState(t));samples++;
    if(Math.hypot(now[0]!.x-now[1]!.x,now[0]!.y-now[1]!.y)>.3)apart++;
    for(const c of now)if(c.lift===.1)rests.add(Math.round(c.x)+','+Math.round(c.y));
  }
  assert.ok(apart>samples*.7,'not flying in lockstep');
  assert.ok(rests.size>=3,'visits several flowers: '+[...rests].join(' '));
});

test('a crab digs into the sand and surfaces somewhere else',()=>{
  const wild=createWildlife(),crabs=[kind({id:'caranguejo',behavior:'crawl',near:['n:praia'],ground:'sand',density:1})];
  let buried=0,digging=0,lastAlpha=0;const surfaces=new Set<string>();
  let last=wild.list(crabs,beachState(0))[0]!;
  for(let t=0;t<240;t+=1/32){
    const c=wild.list(crabs,beachState(t))[0]!;
    if(c.alpha===0)buried++;
    if((c.digging??0)>.3)digging++;
    if(lastAlpha<.5&&c.alpha>=.5)surfaces.add(Math.round(c.x*2)+','+Math.round(c.y*2));
    if(c.alpha>.2&&last.alpha>.2)assert.ok(Math.hypot(c.x-last.x,c.y-last.y)<.6,'no jump while visible');
    lastAlpha=c.alpha;last=c;
  }
  assert.ok(buried>100,'stays buried a while');
  assert.ok(digging>100,'sand flies while digging and surfacing');
  assert.ok(surfaces.size>=3,'surfaces in different places: '+[...surfaces].join(' '));
});

test('gulls rest and fly their own routes to different places',()=>{
  const wild=createWildlife(),gulls=[kind({id:'gaivota',behavior:'gull',near:['n:praia'],ground:'sand',density:1,perHome:3})];
  const rests=new Set<string>();let mixed=0,high=0;
  let last=new Map(wild.list(gulls,beachState(0)).map(c=>[c.key,c]));
  for(let t=0;t<300;t+=1/32){
    const now=wild.list(gulls,beachState(t));
    if(now.some(c=>c.lift>.5)&&now.some(c=>c.lift===0))mixed++;
    if(now.some(c=>c.lift>1))high++;
    for(const c of now){
      if(c.lift===0)rests.add(Math.round(c.x)+','+Math.round(c.y));
      const p=last.get(c.key)!;assert.ok(Math.hypot(c.x-p.x,c.y-p.y)<.6,`${c.key} jumped`);
    }
    last=new Map(now.map(c=>[c.key,c]));
  }
  assert.ok(high>100,'really flies');
  assert.ok(mixed>100,'not all flying at the same time');
  assert.ok(rests.size>=4,'settles in different places: '+[...rests].join(' '));
});

test('about half the birds are strongly coloured, the rest stay as drawn, each one stable',()=>{
  const trees={...map,packProps:Array.from({length:120},(_,i)=>({pack:'n',prop:'arvore',x:(i%12)*5+2,y:Math.floor(i/12)*6+2}))};
  const all={x:0,y:0,w:59,h:59},birds=[kinds[2]],wild=createWildlife();
  const first=wild.list(birds,state(5,all,{map:trees}));
  assert.equal(first.length,120);
  const coloured=first.filter(c=>c.colors);
  assert.equal(BIRD_COLOR_SHARE,.5);
  assert.ok(coloured.length/first.length>.35&&coloured.length/first.length<.65,
    `${coloured.length}/${first.length} coloured`);
  assert.ok(new Set(coloured.map(c=>c.colors?.wing)).size>=6,'varied colours');
  assert.ok(new Set(coloured.map(c=>c.colors?.pattern)).size>=3,'varied patterns');
  const later=new Map(wild.list(birds,state(97,all,{map:trees})).map(c=>[c.key,c.colors]));
  for(const c of first)assert.deepEqual(later.get(c.key),c.colors,'same bird, same colours');
  // A configured palette wins for every bird, plain ones included.
  const custom=wild.list([kind({id:'passaro',behavior:'bird',near:['n:arvore'],density:1,
    colors:[{wing:'#112233',accent:'#ffcc00',pattern:'bands'}]})],state(5,all,{map:trees}));
  assert.ok(custom.every(c=>c.colors?.wing==='#112233'&&c.colors?.pattern==='bands'),'configured palette respected');
  // Gulls and bees keep their own look: no default colours.
  const gulls=wild.list([kind({id:'gaivota',behavior:'gull',near:['n:praia'],ground:'sand',density:1})],beachState(3));
  assert.ok(gulls.length&&gulls.every(c=>c.colors===undefined),'gulls untouched');
  for(const scheme of BIRD_COLORS){
    const rgb=[1,3,5].map(at=>parseInt(scheme.wing.slice(at,at+2),16));
    assert.ok(Math.max(...rgb)-Math.min(...rgb)>=90||Math.min(...rgb)>=200,scheme.wing+' is strong');
  }
});

test('repainting a bird colours body and breast, keeping outline, eye, alpha and shading',()=>{
  // 16x16 frame: mid grey-brown feathers, a pale patch, dark outline and eye, transparent corner.
  const px=new Uint8ClampedArray(16*16*4);
  for(let i=0;i<16*16;i++)px.set([150,130,110,255],i*4);
  px.set([20,16,24,255],0);px.set([0,0,0,0],4);
  px.set([30,25,20,255],(4*16+12)*4); // the eye
  px.set([90,75,60,255],(8*16+4)*4); // a shaded feather on the back
  px.set([230,220,200,255],(8*16+6)*4); // a lit feather on the back
  const out=recolorBirdPixels(px,16,16,{wing:'#1e6ff2',accent:'#ff7a1a',pattern:'plain'});
  assert.deepEqual([...out.slice(0,4)],[20,16,24,255],'outline stays dark');
  assert.equal(out[7],0,'transparent stays transparent');
  assert.deepEqual([...out.slice((4*16+12)*4,(4*16+12)*4+4)],[30,25,20,255],'eye stays dark');
  const back=(6*16+4)*4;
  assert.ok(out[back+2]>170&&out[back]<80,'back is really blue, not brown under a tint');
  const breast=(13*16+13)*4;
  assert.ok(out[breast]>200&&out[breast+1]>70&&out[breast+1]<170&&out[breast+2]<80,'breast is orange');
  assert.ok(out[(8*16+6)*4+2]>out[(8*16+4)*4+2]+40,'the art shading survives the repaint');
  const bands=recolorBirdPixels(px,16,16,{wing:'#e8262d',accent:'#ffe9a8',pattern:'bands'});
  let barred=0;
  for(let y=3;y<11;y++)for(let x=1;x<10;x++){const i=(y*16+x)*4;if(bands[i]>200&&bands[i+1]>180)barred++;}
  assert.ok(barred>4,'wing bars appear in the accent colour: '+barred);
});
