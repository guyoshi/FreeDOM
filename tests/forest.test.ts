import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file='Projects/island-demo/island-demo.freedom.json';
const open=()=>{
  const d=JSON.parse(readFileSync(file,'utf8'));d.project.routine??={startHour:8,dayLengthMs:1440000};
  const g=new Game(d.project,d.rules,undefined,()=>0) as any,id=Object.keys(g.sim.state().agents)[0];
  g.sim.changeItem(id,'machado',1);g.sim.changeItem(id,'enxada',1);
  return {d,g,id};
};
const wood=(g:any,id:string)=>g.sim.state().agents[id].inventory.madeira??0;
const at=(g:any,p:any)=>g.map.packProps.filter((q:any)=>q.x===p.x&&q.y===p.y).map((q:any)=>q.prop);
test('a felled tree is followed by its stump, and nothing is left',{skip:!existsSync(file)},()=>{
  const {g,id}=open(),tree=g.map.packProps.find((p:any)=>p.prop==='arvore'),before=wood(g,id);
  g.sim.order({kind:'interact',agentId:id,objectId:'tag-p-'+tree.id,interaction:'cortavel',priority:100});
  const seen:string[]=[];
  for(let i=0;i<1500&&wood(g,id)<before+10;i++){g.tick();if(at(g,tree).includes('toco-cortado')&&!seen.length)seen.push('toco');}
  assert.deepEqual(seen,['toco']);assert.equal(wood(g,id),before+10);assert.ok(!at(g,tree).includes('toco-cortado'));
});
test('cutting an area takes each stump before the next tree',{skip:!existsSync(file)},()=>{
  const {g,id}=open(),trees=g.gatherTargets('cortar');
  const first=trees.find((a:any)=>trees.some((b:any)=>b!==a&&Math.abs(a.x-b.x)<6&&Math.abs(a.y-b.y)<6));
  g.orderArea(id,'cortar',{x:first.x-5,y:first.y-5},{x:first.x+5,y:first.y+5});
  const gains:number[]=[];let last=wood(g,id);
  for(let i=0;i<3000&&gains.length<4;i++){g.tick();const n=wood(g,id);if(n!==last){gains.push(n-last);last=n;}}
  console.log('gains in order',gains);
  assert.deepEqual(gains.slice(0,4),[8,2,8,2]);
});
test('a sapling can be pulled with the hoe',{skip:!existsSync(file)},()=>{
  const {g,id}=open(),tree=g.map.packProps.find((p:any)=>p.prop==='arvore');
  g.changesOf().addedProps=[{id:'x-muda',pack:'cultivo-inicial',prop:'muda-folhosa',x:tree.x+2,y:tree.y+2}];g.remap();
  assert.deepEqual(g.actionsAt('tag-p-x-muda').map((a:any)=>a.label),['Arrancar muda']);
  g.sim.order({kind:'interact',agentId:id,objectId:'tag-p-x-muda',interaction:'arrancar',priority:100});
  for(let i=0;i<1500&&g.map.packProps.some((p:any)=>p.id==='x-muda');i++)g.tick();
  assert.ok(!g.map.packProps.some((p:any)=>p.id==='x-muda'));
});
test('the island never drops below its floor of trees',{skip:!existsSync(file)},()=>{
  const {d,g}=open(),kinds=d.project.settings.renewal.forest[0].props;
  const count=()=>g.map.packProps.filter((p:any)=>kinds.includes(p.pack+':'+p.prop)).length;
  g.changesOf().removed.push(...g.map.packProps.filter((p:any)=>kinds.includes(p.pack+':'+p.prop)).map((p:any)=>'tag-p-'+p.id));g.remap();
  const floor=200+20*g.population();
  for(let days=0;count()<floor&&days<60;days++){g.changes.day++;g.renew();}
  assert.equal(count(),floor);
  g.changes.day+=5;g.renew();g.changes.day+=5;g.renew();assert.equal(count(),floor);
});
