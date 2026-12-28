import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';

const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));

test('every warehouse after the first adds its places to the shared stock',()=>{
  const game=new Game(file.project,file.rules),base=file.project.economy.warehouse.slots,def=game.project.economy!.buildings!.find(b=>b.opens==='warehouse')!;
  assert.equal(game.warehouseSlots(),base);
  const builds=(game as unknown as {builds:{id:string;mapId:string;building:string;done:boolean;x:number;y:number;progress:number;total:number;paid:boolean}[]}).builds;
  const site=(n:number,done:boolean)=>({id:'a'+n,mapId:game.mapId,building:def.id,done,x:n*10,y:10,progress:0,total:1,paid:true});
  builds.push(site(1,true));assert.equal(game.warehouseSlots(),base);
  builds.push(site(2,false));assert.equal(game.warehouseSlots(),base,'an unfinished one adds nothing');
  builds.push(site(3,true));assert.equal(game.warehouseSlots(),base*2);
});

test("the player's map pins are saved and can be taken off",()=>{
  const game=new Game(file.project,file.rules);
  game.pin({x:12,y:14});game.pin({x:20,y:21});
  assert.throws(()=>game.pin({x:-1,y:0}),/ponto dentro do mapa/);
  const again=new Game(file.project,file.rules,game.save());
  assert.deepEqual(again.pins().map(a=>[a.x,a.y]),[[12,14],[20,21]]);
  again.unpin(again.pins()[0].id);assert.equal(again.pins().length,1);
});
