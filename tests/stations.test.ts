import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {lampsOf} from '../packages/studio/canvas.ts';
const file='Projects/island-demo/island-demo.freedom.json';
const open=()=>{
  const d=JSON.parse(readFileSync(file,'utf8'));d.project.routine??={startHour:8,dayLengthMs:1440000};
  const g=new Game(d.project,d.rules,undefined,()=>0) as any,id=Object.keys(g.sim.state().agents)[0];
  return {d,g,id};
};
const bag=(g:any,id:string,item:string)=>g.sim.state().agents[id].inventory[item]??0;
/** Places a building at the first free spot near the resident and works until it stands. */
function raise(g:any,id:string,building:string){
  for(const c of g.project.economy.buildings.find((b:any)=>b.id===building).cost)g.sim.changeItem(id,c.item,c.count);
  const me=g.actorCell(id);
  for(let r=2;r<14;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    const at={x:me.x+dx,y:me.y+dy};if(g.buildProblem(building,at))continue;
    const site=g.placeBuilding(building,at);g.assignBuilder(site,id);
    for(let i=0;i<4000&&!g.builds.find((b:any)=>b.id===site).done;i++)g.tick();
    assert.ok(g.builds.find((b:any)=>b.id===site).done,building+' was not built');return 'tag-p-'+site;
  }
  assert.fail('no room for '+building);
}
for(const [building,order,needs,out] of [['bancada','fazer-machado',{madeira:2,pedra:2},'machado'],['fornalha','fazer-carvao',{madeira:2},'carvao']] as const)
test(`a resident makes ${out} at the ${building}`,{skip:!existsSync(file)},()=>{
  const {g,id}=open(),station=raise(g,id,building);
  assert.ok(g.actionsAt(station).some((a:any)=>a.id===order&&a.recipe));
  for(const [item,n] of Object.entries(needs))g.sim.changeItem(id,item,n);
  const before=bag(g,id,out);g.orderPlacement(id,station,order);
  for(let i=0;i<3000&&bag(g,id,out)===before;i++)g.tick();
  assert.equal(bag(g,id,out),before+1);
});
test('the simple lantern gives light once built',{skip:!existsSync(file)},()=>{
  const {g,id}=open(),before=lampsOf(g.project,g.map).length;raise(g,id,'lampiao');
  assert.equal(lampsOf(g.project,g.map).length,before+1);
});
