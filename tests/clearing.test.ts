import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';

const doc=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
test('tall grass is cut with the sickle before digging, and paths are never dug',()=>{
  const g=new Game(doc.project,doc.rules),map=g.map,cells=[];
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)cells.push({x,y});
  const id=g.characters().find(c=>c.id!=='player')!.id;
  const tall=cells.find(p=>g.clearingCells(p,p).length)!;
  assert.equal(g.preparationCells(tall,tall).length,0);
  g.exchangeItems(id,'inventory',{foice:1});
  g.clearArea(id,tall,tall);
  for(let i=0;i<600&&g.map.overlays![tall.y*g.map.width+tall.x];i++)g.tick();
  assert.equal(g.map.overlays![tall.y*g.map.width+tall.x],'');
  assert.equal(g.preparationCells(tall,tall).length,1);
  const again=new Game(doc.project,doc.rules,g.save());
  assert.equal(again.map.overlays![tall.y*again.map.width+tall.x],'');
  const on=cells.find(p=>g.preparationCells(p,p).length===1&&(p.x!==tall.x||p.y!==tall.y))!;
  g.map.overlays![on.y*g.map.width+on.x]='ilha:caminho';
  assert.equal(g.preparationCells(on,on).length,0);
  assert.throws(()=>g.placeItem('semente-macieira',on),/caminho/);
});
