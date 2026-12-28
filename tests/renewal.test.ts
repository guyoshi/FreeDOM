import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {Game} from '../packages/core/game.ts';
import {happens,pickCells} from '../packages/core/renewal.ts';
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
  assert.ok(tide.filter(p=>p.prop==='garrafa').length<4);
  assert.equal(tide.filter(p=>p.prop==='galho').length,18);
  for(const p of tide)assert.equal(g.map.materials![p.y*g.map.width+p.x],'ilha:areia');
  for(let i=0;i<5;i++)next();
  assert.equal(g.map.packProps!.filter(p=>p.pack==='mare'&&['galho','seixo'].includes(p.prop)).length,36);
  for(let i=0;i<40;i++)next();
  for(const prop of ['garrafa','lata'])assert.equal(g.map.packProps!.filter(p=>p.prop===prop).length,4);
});

test('o lixo vem só em algumas manhãs',()=>{
  const days=Array.from({length:100},(_,d)=>happens('ilha:'+d,30)).filter(Boolean).length;
  assert.ok(days>15&&days<45);assert.equal(happens('x'),true);
});

test('a árvore derrubada deixa um toco que não atrapalha e volta ali, ou como muda ao lado',()=>{
  const w=validateWorkspace(applyRenewal(JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'))));
  const g=new Game(w.project,w.rules),inner=g as unknown as {changes:{day:number;maps:Record<string,object>};renew():void;remap():void;felled:object[];changesOf():{removed:string[];addedProps?:object[]}};
  const building=w.project.economy!.buildings![0].id,trees=g.map.packProps!.filter(p=>p.prop==='pinheiro');
  const fell=(p:{id:string;pack:string;prop:string;x:number;y:number})=>{
    const c=inner.changesOf(),stump='stump-'+p.id;c.removed.push('tag-p-'+p.id);(c.addedProps??=[]).push({id:stump,pack:'corte-ilha',prop:'toco-cortado',x:p.x,y:p.y});
    inner.felled.push({map:g.mapId,x:p.x,y:p.y,prop:p.pack+':'+p.prop,day:inner.changes.day,stump});inner.remap();return stump;
  };
  const free=trees.filter(p=>{fell(p);const ok=!g.buildProblem(building,p);return ok;}).slice(0,2);
  assert.ok(free.length===2,'há árvores com espaço para construir no lugar');
  const [back,built]=free,at=(x:number,y:number)=>(g.map.packProps??[]).filter(p=>p.x===x&&p.y===y).map(p=>p.prop);
  g.placeBuilding(building,built);
  assert.deepEqual(at(built.x,built.y),[]);
  const next=()=>{inner.changes.day++;inner.renew();};
  for(let i=0;i<3;i++)next();
  assert.deepEqual(at(back.x,back.y),['toco-cortado']);
  next();assert.deepEqual(at(back.x,back.y),['pinheiro']);
  const young=()=>g.map.packProps!.filter(p=>p.prop==='muda-pinheiro');
  assert.ok(young().length>=1);
  const count=()=>g.map.packProps!.filter(p=>p.prop==='pinheiro').length,before=count();
  next();next();assert.equal(young().length,0);assert.ok(count()>before);
  assert.equal(JSON.stringify(g.save().felled??[]).includes(built.id),false);
});
