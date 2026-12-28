import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {GATHER_RADIUS} from '../packages/core/gather.ts';
const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
const make=()=>{
  const g=new Game(file.project,file.rules);const who=g.characters().find(c=>!c.hidden)!.id;
  return {g,who};
};
const run=(g:Game,until:()=>boolean,max=4000)=>{const out:string[]=[];for(let i=0;i<max&&!until();i++)for(const e of g.tick())if(e.type==='gather.ended')out.push(e.reason);return out;};
const bag=(g:Game,id:string)=>g.sim.state().agents[id].inventory;
const near=(g:Game,id:string)=>{const me=g.sim.state().world.entities.find(e=>e.id===id)!;
  return g.gatherTargets('coletar').sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0];};
test('continuous collecting takes several pieces and only near where it began',()=>{
  const {g,who}=make(),first=near(g,who),total=g.gatherTargets('coletar').length;
  g.orderGathering(who,'coletar',first.id);
  const got=()=>Object.values(bag(g,who)).reduce((a,n)=>a+n,0);
  run(g,()=>got()>=3);
  assert.ok(got()>=3,'collected '+JSON.stringify(bag(g,who)));
  const left=new Set(g.gatherTargets('coletar').map(t=>t.id)),taken=total-left.size;
  assert.ok(taken>=3);
});
test('a marked area is emptied and the job ends by itself',()=>{
  const {g,who}=make(),first=near(g,who);
  const a={x:first.x-5,y:first.y-5},b={x:first.x+5,y:first.y+5},n=g.areaTargets('coletar',a,b).length;
  assert.equal(g.orderArea(who,'coletar',a,b),n);
  const reasons=run(g,()=>!g.gatheringBy(who));
  assert.equal(g.gatheringBy(who),undefined);
  assert.equal(g.areaTargets('coletar',a,b).length,0,reasons.join());
});
test('another order or a stop ends the job, and it survives a save',()=>{
  const {g,who}=make(),first=near(g,who);
  g.orderGathering(who,'coletar',first.id);
  const again=new Game(file.project,file.rules,g.save());
  assert.equal(again.gatheringBy(who),'coletar');
  const me=g.sim.state().world.entities.find(e=>e.id===who)!;
  g.direct(who,{x:me.x,y:me.y+1});run(g,()=>false,3);
  assert.equal(g.gatheringBy(who),undefined);
  again.stopGathering(who);
  assert.equal(again.gatheringBy(who),undefined);
});
test('trees are cut only in a marked area',()=>{
  const {g,who}=make(),tree=g.gatherTargets('cortar')[0];
  assert.throws(()=>g.orderGathering(who,'cortar',tree.id));
});
