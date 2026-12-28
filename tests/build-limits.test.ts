import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
const spot=(g:Game,id:string)=>{for(let y=130;y<170;y++)for(let x=70;x<120;x++)if(!g.buildProblem(id,{x,y}))return {x,y};};
test('up to five warehouses, and one house per resident plus one waiting',()=>{
  const g=new Game(file.project,file.rules);
  for(let i=0;i<5;i++)g.placeBuilding('armazem',spot(g,'armazem')!);
  assert.match(g.buildProblem('armazem',{x:0,y:0}),/Limite/);
  g.placeBuilding('casa',spot(g,'casa')!);g.placeBuilding('casa',spot(g,'casa')!);
  assert.match(g.buildProblem('casa',{x:0,y:0}),/uma por morador/);
});
