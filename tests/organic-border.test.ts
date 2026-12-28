import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outlines,nestingOrder} from '../packages/core/organic-border.ts';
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
