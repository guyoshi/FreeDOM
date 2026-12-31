import test from 'node:test';
import assert from 'node:assert/strict';
import {cellsNear,installStarterDrops,pickSpreadCells,renewalSchema} from '../packages/core/renewal.ts';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
test('cells near some points stay inside the map and are not repeated',()=>{
  assert.deepEqual([...cellsNear([{x:0,y:0}],1,4,4)].sort((a,b)=>a-b),[0,1,4,5]);
  assert.equal(cellsNear([{x:1,y:1},{x:2,y:1}],1,8,8).size,12);
  assert.equal(cellsNear([],3,8,8).size,0);
});
test('a daily drop may ask for scenery close by and for months, and still works without them',()=>{
  const drop={prop:'wild:cone',on:'land:grass',perDay:2,max:4};
  assert.ok(renewalSchema.safeParse({drops:[drop,{...drop,near:{props:['wild:pine'],radius:1},months:[4,5]}]}).success);
  assert.ok(!renewalSchema.safeParse({drops:[{...drop,near:{props:[],radius:1}}]}).success);
  assert.ok(!renewalSchema.safeParse({drops:[{...drop,months:[0]}]}).success);
});
test('a drop may seed a starter scatter and guarantee a floor, never past its max',()=>{
  const drop={prop:'wild:cone',on:'land:grass',perDay:2,max:10,initial:8,floor:3};
  assert.ok(renewalSchema.safeParse({drops:[drop]}).success);
  assert.ok(!renewalSchema.safeParse({drops:[{...drop,floor:11}]}).success);
  assert.ok(!renewalSchema.safeParse({drops:[{...drop,initial:11}]}).success);
});
test('spread picks keep their distance when the ground allows, and never return fewer',()=>{
  const free=Array.from({length:400},(_,i)=>i),cells=pickSpreadCells('seed',free,12,20);
  assert.equal(cells.length,12);assert.equal(new Set(cells).size,12);
  for(const a of cells)for(const b of cells)if(a!==b)
    assert.ok(Math.max(Math.abs(a%20-b%20),Math.abs(Math.floor(a/20)-Math.floor(b/20)))>3,`${a} ${b}`);
  assert.equal(pickSpreadCells('seed',[0,1,2],3,20).length,3,'tight ground still fills');
});
test('loose wood and pebbles gain a starter scatter, a floor and island ground; own rules stay',()=>{
  const project:any={packs:[{id:'ilha',materials:[{id:'areia'},{id:'grama'},{id:'terra'},{id:'agua',blocked:true},{id:'caminho'}],props:[]}],
    settings:{renewal:{drops:[{prop:'mare:galho',on:'ilha:areia',perDay:6,max:18},{prop:'mare:seixo',on:'ilha:areia',perDay:6,max:18},
      {prop:'mare:garrafa',on:'ilha:areia',perDay:2,max:4,chance:30}]}}};
  installStarterDrops(project);
  const [galho,seixo,garrafa]=project.settings.renewal.drops;
  for(const rule of [galho,seixo]){
    assert.equal(rule.initial,42);assert.equal(rule.floor,12);assert.equal(rule.perDay,3);assert.equal(rule.max,48);
    assert.ok(rule.on.includes('ilha:grama')&&rule.on.includes('ilha:areia'),'island and beach');
    assert.ok(!rule.on.includes('ilha:agua')&&!rule.on.includes('ilha:caminho'));
  }
  assert.equal(galho.less.item,'madeira');assert.equal(seixo.less.item,'pedra');
  assert.equal(garrafa.initial,undefined,'litter is not starter material');
  installStarterDrops(project);
  assert.equal(project.settings.renewal.drops[0].initial,42,'idempotent');
});
test('a new game starts scattered with starter pieces and dawn restores the floor',()=>{
  const w=newGame('blank','Ilha',30,20);
  w.project.scene.entities.forEach(e=>delete e.behavior);
  const prop=(id:string)=>({id,name:id,image:'i',x:0,y:0,w:1,h:1,footprint:{w:1,h:1},ground:true,solid:false,collision:'none'});
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  w.project.packs=[{format:'freedom-tileset',version:1,id:'m',name:'M',tileSize:48,character:{width:32,height:48},
    images:[{id:'i',src:png,columns:1,rows:1}],materials:[],props:[prop('galho'),prop('seixo')]}] as never;
  w.project.settings={...w.project.settings,renewal:{drops:[
    {prop:'m:galho',on:'ilha:grama',perDay:1,max:20,initial:10,floor:4,chance:1,less:{item:'madeira',at:1}},
    {prop:'m:seixo',on:'ilha:grama',perDay:1,max:20,initial:8,floor:3}]}} as never;
  w.project.economy={currencies:[],items:[{id:'madeira',name:'Madeira',icon:'🪵',category:'material'}],warehouse:{slots:8},inventory:{slots:8}} as never;
  w.project.routine={startHour:23.9,dayLengthMs:24*3000};
  const g=new Game(w.project,w.rules),count=(p:string)=>g.map.packProps!.filter(x=>x.prop===p).length;
  assert.equal(count('galho'),10,'starter wood scattered at once');
  assert.equal(count('seixo'),8,'starter pebbles scattered at once');
  const again=new Game(g.project,g.rules,g.save());
  assert.equal(again.map.packProps!.filter(x=>x.prop==='galho').length,10,'reload does not scatter again');
  // Take nearly everything, fill the store, and let dawn come: the floor returns anyway.
  const save=g.save();save.world!.maps[g.mapId].addedProps=save.world!.maps[g.mapId].addedProps!.filter(p=>p.prop==='galho').slice(0,1);
  save.store!.inventory.madeira=99;
  const dawn=new Game(g.project,g.rules,save);
  for(let i=0;i<20;i++)dawn.tick();
  assert.ok(dawn.map.packProps!.filter(x=>x.prop==='galho').length>=4,'floor restored despite chance and stock');
  assert.ok(dawn.map.packProps!.filter(x=>x.prop==='seixo').length>=3,'pebble floor restored');
});
