import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {addIslandTerrain} from '../examples/island/apply-terrain.ts';
import {collisionOf} from '../packages/core/collision.ts';

test('caminho: pinta, passa sob o portão, salva e volta no reembolso',()=>{
  const w=validateWorkspace(JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'))),e=w.project.economy!;
  addIslandTerrain(e,w.project.packs);e.inventory.start!.pedra=10;e.inventory.start!.madeira=10;
  const g=new Game(w.project,w.rules),have=()=>(g.store!.inventory.pedra??0)+(g.store!.warehouse.pedra??0);
  let at={x:-1,y:-1};
  for(let y=0;y<g.map.height&&at.x<0;y++)for(let x=0;x<g.map.width;x++)if(!g.pieceProblem('portao',{x,y})&&!g.pieceProblem('piso-grama-alta',{x,y})){at={x,y};break;}
  const stone=have(),cell=at.y*g.map.width+at.x;
  g.placePiece('portao',at);g.placePiece('piso-caminho',at);
  assert.equal(g.map.overlays![cell],'ilha:caminho');assert.equal(stone-have(),1);
  assert.ok(g.pieceProblem('piso-grama-alta',at));
  const again=new Game(w.project,w.rules,g.save());
  assert.equal(again.map.overlays![cell],'ilha:caminho');
  assert.ok(g.removePiece(at));assert.ok(g.removePiece(at));
  assert.equal(g.pieceAt(at),false);assert.equal(have(),stone);
  g.placePiece('piso-grama-alta',at);assert.equal(g.map.overlays![cell],'ilha:grama-alta');
});

test('o terreno é fixo: nada sobre água ou areia, e Y não apaga o que é do mapa',()=>{
  const w=validateWorkspace(JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'))),e=w.project.economy!;
  addIslandTerrain(e,w.project.packs);e.inventory.start!.pedra=10;
  const g=new Game(w.project,w.rules),{width,materials,overlays}=g.map,at=(i:number)=>({x:i%width,y:Math.floor(i/width)});
  for(const [i,m] of materials!.entries())if(m!=='ilha:grama'){
    if(m!=='ilha:areia')assert.ok(g.pieceProblem('piso-caminho',at(i)),m);assert.ok(g.pieceProblem('piso-grama-alta',at(i)),m);
  }
  const own=overlays!.findIndex(v=>v==='ilha:grama-alta');
  assert.equal(g.removePiece(at(own)),false);assert.equal(g.map.overlays![own],'ilha:grama-alta');
});

test('ponte: sai da margem, atravessa o rio e deixa passar',()=>{
  const w=validateWorkspace(JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'))),e=w.project.economy!;
  addIslandTerrain(e,w.project.packs);e.inventory.start!.madeira=10;
  const g=new Game(w.project,w.rules),{width}=g.map,left={x:21,y:14},right={x:22,y:14},cell=(p:{x:number;y:number})=>p.y*width+p.x;
  assert.equal(g.map.materials![cell(left)],'ilha:rio');
  const open=(p:{x:number;y:number})=>collisionOf(w.project,g.map,[]).passable(p);
  assert.equal(open(left),false);
  assert.ok(g.pieceProblem('piso-ponte',{x:0,y:0}));
  g.placePiece('piso-ponte',left);g.placePiece('piso-ponte',right);
  assert.ok(open(left)&&open(right));
  assert.ok(g.pieceProblem('cerca',left));
  assert.ok(g.removePiece(right));assert.equal(open(right),false);
});
