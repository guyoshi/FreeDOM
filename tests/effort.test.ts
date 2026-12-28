import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file='Projects/island-demo/island-demo.freedom.json';
test('chopping trees takes a while and tires, but not after a few',{skip:!existsSync(file)},()=>{
  const d=JSON.parse(readFileSync(file,'utf8'));d.project.routine={startHour:8,dayLengthMs:1440000,...d.project.routine};
  const g=new Game(d.project,d.rules,undefined,()=>0),id=Object.keys(g.sim.state().agents)[0];
  g.sim.changeItem(id,'machado',1);
  const have=()=>g.sim.state().agents[id].inventory.madeira??0,state=()=>g.sim.state().agents[id].attributes;
  const trees=g.map.packProps!.filter(p=>p.pack==='ilha'&&p.prop==='arvore'||p.prop==='pinheiro').map(p=>'tag-p-'+p.id);
  let done=0,tired=0;const before=state().energy;
  for(const tree of trees){
    if(done>=14||g.sim.condition(id)!.exhausted)break;
    const at=have();try{g.sim.order({kind:'interact',agentId:id,objectId:tree,interaction:'cortavel'});}catch{continue;}
    for(let i=0;i<600&&have()===at;i++){g.tick();if(!g.sim.state().orders.some(o=>o.status==='active'||o.status==='queued'))break;}
    if(have()>at){done++;if(!tired&&g.sim.condition(id)!.tired)tired=done;}
  }
  console.log('trees cut',done,'tired after',tired||'-','energy',before,'->',state().energy,'food',state().food);
  assert.ok(done>=6);assert.ok(!tired||tired>=6);
});
