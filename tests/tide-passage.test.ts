import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collisionOf,TIDE_CLOSED} from '../packages/core/collision.ts';
import {newGame,ILHA_PACK} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';

/** Um mapa com uma passagem marcada `tide: 'low'` (o mangue) entre dois lados de terra. */
function mangrove(){
  const w=newGame('blank','Mangue',12,8),p=w.project,pack=structuredClone(ILHA_PACK);
  pack.materials=[...pack.materials,{id:'passagem',name:'Passagem do mangue',image:pack.images[0].id,priority:10,variants:0,
    frames:1,fps:0,blocked:false,slow:true,void:false,soft:true,category:'agua',tide:'low'} as never];
  p.packs=[pack];
  const materials=Array<string>(12*8).fill('ilha:grama');
  materials[3*12+5]='ilha:passagem';materials[3*12+6]='ilha:passagem';
  p.scene.materials=materials;
  return p;
}

test('a tidal passage is open at low tide and closed when the sea rises',()=>{
  const p=mangrove();
  const at=(tide:number)=>collisionOf(p,p.scene,[],{tide});
  assert.ok(at(0).passable({x:5,y:3}),'maré baixa: passa');
  assert.ok(at(.5).passable({x:6,y:3}),'maré subindo ainda passa');
  assert.ok(!at(TIDE_CLOSED).passable({x:5,y:3}),'da maré fechada em diante: fechado');
  assert.ok(!at(1).passable({x:5,y:3}),'maré alta: fechado');
  assert.ok(at(1).passable({x:0,y:0}),'a terra firme continua aberta');
});

test('the game opens the passage in the afternoon low tide and closes it at night',()=>{
  const p=mangrove();
  const g=new Game(p,{schemaVersion:1,attributes:[{id:'energy',max:100,initial:100,perTick:-1}],objectTypes:[],autonomy:[]} as never);
  (g as unknown as {routineHour:number}).routineHour=2;
  assert.ok(!g.canWalk({x:5,y:3}),'de madrugada a maré cobre a passagem');
  (g as unknown as {routineHour:number}).routineHour=14;
  assert.ok(g.canWalk({x:5,y:3}),'à tarde, maré baixa, a passagem abre');
  (g as unknown as {routineHour:number}).routineHour=20;
  assert.ok(!g.canWalk({x:5,y:3}),'à noite fecha de novo');
});
