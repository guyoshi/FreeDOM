import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file='Projects/island-demo/island-demo.freedom.json';
test('soil, buildings and paths stop at the island limits',{skip:!existsSync(file)},()=>{
  const d=JSON.parse(readFileSync(file,'utf8'));d.project.routine??={startHour:8,dayLengthMs:1440000};
  d.project.settings.limits={buildings:1,placed:3,painted:1};
  const g=new Game(d.project,d.rules,undefined,()=>0) as any,id=Object.keys(g.sim.state().agents)[0];
  assert.match(g.buildProblem('casa',{x:5,y:5}),/limite de 1 construções|Limite/);
  let cell:any;
  for(let y=2;y<g.map.height-8&&!cell;y++)for(let x=2;x<g.map.width-8&&!cell;x++)if(g.preparationCells({x,y},{x:x+4,y:y+4}).length>8)cell={x,y};
  assert.equal(g.prepareArea(id,cell,{x:cell.x+4,y:cell.y+4}),3);
  assert.throws(()=>g.prepareArea(id,cell,{x:cell.x+4,y:cell.y+4}),/Limite de 3/);
});
