import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outlines,nestingOrder,freeEnds} from '../packages/core/organic-border.ts';
import {editMap} from '../packages/core/scene-editor.ts';
import {readFileSync} from 'node:fs';
import {validateProject} from '../packages/core/model.ts';

test('outlines close around each island, including cells touching by a corner',()=>{
  const cells=['x..','.x.','...'];
  const loops=outlines(3,3,(x,y)=>cells[y][x]==='x',0);
  assert.equal(loops.flat().length,outlines(3,3,(x,y)=>cells[y][x]==='x',1).flat().length);
  assert.ok(loops.length>=1&&loops.every(l=>l.length>=4));
});
test('the material that touches water is drawn outside the inner one',()=>{
  const cells=[...'wwwww','w',...'sss','w','w','s','g','s','w','w',...'sss','w',...'wwwww'];
  assert.deepEqual(nestingOrder(cells,5,5,['g','s'],r=>r==='w'),['s','g']);
});
test('border setting is saved per map and can be turned off',()=>{
  const p=JSON.parse(readFileSync(new URL('../examples/island/project.json',import.meta.url),'utf8'));
  validateProject(p);
  const on=editMap(p,p.scene.id,[{type:'scene.border',material:'ilha:areia',border:{smooth:.7,foam:true}}]);
  assert.deepEqual(on.scene.borders,{'ilha:areia':{smooth:.7,foam:true}});
  assert.equal(editMap(on,p.scene.id,[{type:'scene.border',material:'ilha:areia',border:null}]).scene.borders,undefined);
});

test('path ends fade only when they touch no other path',()=>{
  const main={width:1,points:[{x:0,y:5},{x:10,y:5}]},branch={width:1,points:[{x:5,y:5},{x:5,y:9}]};
  assert.deepEqual(freeEnds([main,branch]),[{x:0,y:5},{x:10,y:5},{x:5,y:9}]);
});

test('thin shapes keep a body when sampled finely',()=>{
  const [loop]=outlines(5,5,(x,y)=>x===2&&y===2,1,3);
  const xs=loop.map(p=>p[0]);
  assert.ok(Math.max(...xs)-Math.min(...xs)>.5);
});

test('straight cells keep their outline on the grid',()=>{
  const [loop]=outlines(5,5,(x,y)=>x>=1&&x<=3&&y>=1&&y<=3,1,1,(x,y)=>x===1&&y===1);
  assert.ok(loop.some(p=>p[2]&&p[0]===1&&p[1]===1));
  assert.ok(!loop.some(p=>p[0]===4&&p[1]===4));
});
