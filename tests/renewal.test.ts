import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {Game} from '../packages/core/game.ts';
import {pickCells} from '../packages/core/renewal.ts';
import {applyRenewal} from '../examples/island/apply-renewal.ts';

test('the same day picks the same cells, never more than are free',()=>{
  assert.deepEqual(pickCells('a',[1,2,3,4,5],3),pickCells('a',[1,2,3,4,5],3));
  assert.equal(new Set(pickCells('b',[1,2],9)).size,2);
});

test('a pedra minerada volta depois dos dias, a maré traz material e nada nasce sob uma construção',()=>{
  const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
  const w=validateWorkspace(applyRenewal(file));
  const g=new Game(w.project,w.rules),inner=g as unknown as {changes:{day:number;maps:Record<string,{removed:string[];off:string[];added:never[];at:object}>};renew():void;remap():void;builds:unknown[]};
  const rocks=g.map.packProps!.filter(p=>p.prop==='rocha-comum').slice(0,2),[back,covered]=rocks;
  inner.changes.maps[g.mapId]={off:[],added:[],at:{},removed:rocks.map(p=>'tag-p-'+p.id)};inner.remap();
  inner.builds.push({id:'b',mapId:g.mapId,building:w.project.economy!.buildings![0].id,x:covered.x,y:covered.y,progress:1,total:1,done:true,paid:true});
  const has=(id:string)=>g.map.objects!.some(o=>o.id==='tag-p-'+id);
  const next=()=>{inner.changes.day++;inner.renew();};
  next();next();assert.equal(has(back.id),false);
  next();assert.equal(has(back.id),true);assert.equal(has(covered.id),false);
  const tide=g.map.packProps!.filter(p=>p.pack==='mare');
  assert.equal(tide.filter(p=>p.prop==='galho').length,18);
  for(const p of tide)assert.equal(g.map.materials![p.y*g.map.width+p.x],'ilha:areia');
  for(let i=0;i<5;i++)next();
  assert.equal(g.map.packProps!.filter(p=>p.pack==='mare').length,36);
});
