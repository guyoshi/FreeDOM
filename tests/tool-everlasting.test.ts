import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../packages/core/simulation.ts';
import {withTagRules} from '../packages/core/tags.ts';

const project=()=>({schemaVersion:1,id:'t',title:'T',scene:{id:'m',width:8,height:3,tileSize:48,tiles:Array(24).fill(''),
  blocked:[],entities:[{id:'ana',name:'Ana',x:4,y:1}],objects:[{id:'pedra',type:'rock',x:1,y:1}]}});
const rules=()=>withTagRules({schemaVersion:1,attributes:[],
  objectTypes:[{id:'rock',label:'Pedra',interactions:[{id:'mine',label:'Minerar',work:3,requires:[],gives:[],effects:[],cooldown:0}]}],
  autonomy:[],tools:{mine:'picareta'},toolLevels:{mine:[{item:'picareta-bronze',uses:250},{item:'picareta-aurora',speed:200,everlasting:true}]},
  wear:{uses:2,pace:50,repair:{item:'madeira',count:1}}} as any);
const run=(s:Simulation,n:number)=>{for(let i=0;i<n;i++)s.tick();};

test('a tool that never wears out is never marked as worn nor asks for mending',()=>{
  const s=new Simulation(project(),rules(),undefined);
  s.changeItem('ana','picareta-aurora',1);
  s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
  run(s,40);
  assert.equal(s.state().orders[0].status,'done');
  assert.equal(s.wearCounts('ana')['picareta-aurora'],undefined,'não gastou nada');
  assert.deepEqual(s.mendable('ana'),[],'não precisa consertar');
  assert.equal(s.wearOf('ana')['picareta-aurora'],undefined,'não aparece como gasta');
});

test('a common tool of the same work still wears out as always',()=>{
  const r=rules();r.toolLevels!.mine=[{item:'picareta-ferro',uses:2}];
  const s=new Simulation(project(),r,undefined);
  s.changeItem('ana','picareta-ferro',1);
  s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
  run(s,40);
  assert.equal(s.wearCounts('ana')['picareta-ferro'],1,'a de ferro gasta como sempre');
});
