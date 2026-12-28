import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {addIslandWork} from '../examples/island/apply-work.ts';
import {addConstruction} from '../examples/island/apply-construction.ts';
import {addIslandFences,standIn} from '../examples/island/apply-fences.ts';

const make=()=>{
  const w=newGame('blank','Ilha',20,14),m=w.project.scene;
  m.materials=Array(m.width*m.height).fill('ilha:grama');
  m.entities.forEach(e=>delete e.behavior);
  return addIslandFences(addConstruction(addIslandWork(w)),standIn());
};
const free=(g:Game)=>{for(let y=3;y<9;y++)for(let x=3;x<14;x++)if([0,1,2,3].every(i=>!g.pieceProblem('cerca',{x:x+i,y})&&!g.pieceProblem('cerca',{x:x+i,y:y+1})))return {x,y};throw Error('sem espaço');};
const wood=(g:Game)=>(g.store!.inventory.madeira??0)+(g.store!.warehouse.madeira??0);
const prop=(g:Game,at:{x:number;y:number})=>g.map.packProps!.find(p=>p.pack==='cercas'&&p.x===at.x&&p.y===at.y)!.prop;

test('fences join their neighbours, the gate lets people through and removing refunds everything',()=>{
  const w=make(),g=new Game(w.project,w.rules),{x,y}=free(g);
  g.store!.inventory.madeira=3;g.store!.warehouse.madeira=20;
  g.placePiece('cerca',{x,y});
  assert.equal(g.store!.inventory.madeira,1,'paid from the inventory first');
  g.placePiece('portao',{x:x+1,y});g.placePiece('cerca',{x:x+2,y});
  assert.equal(wood(g),15);
  assert.equal(prop(g,{x,y}),'cerca-2');assert.equal(prop(g,{x:x+2,y}),'cerca-8');assert.equal(prop(g,{x:x+1,y}),'portao-h');
  assert.equal(g.canWalk({x,y}),false);assert.equal(g.canWalk({x:x+1,y}),true);
  assert.notEqual(g.pieceProblem('cerca',{x,y}),'','occupied');
  const loaded=new Game(w.project,w.rules,g.save());
  assert.ok(loaded.pieceAt({x:x+1,y}));
  assert.equal(g.removePiece({x:x+1,y}),true);assert.equal(prop(g,{x,y}),'cerca-0');assert.equal(wood(g),19);
  assert.equal(g.removePiece({x:x+1,y}),false);
  g.store!.inventory.madeira=0;delete g.store!.inventory.madeira;g.store!.warehouse={madeira:1};
  assert.match(g.pieceProblem('cerca',{x:x+1,y}),/Falta/);
});

test('the setup is repeatable and checks the size of the sheet',()=>{
  const once=make();
  assert.deepEqual(addIslandFences(once,standIn()),once);
  assert.throws(()=>addIslandFences(once,new Uint8Array(30)),/192x240/);
});
