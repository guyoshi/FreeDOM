import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../packages/core/simulation.ts';
import {withTagRules} from '../packages/core/tags.ts';

/** 12 by 3, a block of ice at x=0 and the resident at x=4. */
const project=()=>({schemaVersion:1,id:'t',title:'T',scene:{id:'m',width:12,height:3,tileSize:48,tiles:Array(36).fill(''),
  blocked:[],entities:[{id:'ana',name:'Ana',x:4,y:1}],objects:[{id:'gelo',type:'ice',x:0,y:1}]}});
/** A block of ice that only gives way from the bronze pickaxe (step 4: pedra, ferro, cristal, bronze). */
const rules=()=>withTagRules({schemaVersion:1,attributes:[],
  objectTypes:[{id:'ice',label:'Gelo',interactions:[{id:'mine',label:'Quebrar',work:5,toolFrom:4,requires:[],gives:[],effects:[],cooldown:0,removes:true}]}],
  autonomy:[],tools:{mine:'picareta'},toolLevels:{mine:[{item:'picareta-ferro'},{item:'picareta-cristal'},{item:'picareta-bronze'}]}} as any);
const run=(s:Simulation,n:number)=>Array.from({length:n},()=>s.tick()).flat();
const mine=(s:Simulation)=>s.order({kind:'interact',agentId:'ana',objectId:'gelo',interaction:'mine',priority:100});

test('the ice asks for the bronze pickaxe: a crystal one is not enough',()=>{
  const s=new Simulation(project(),rules(),undefined);
  s.changeItem('ana','picareta',1);s.changeItem('ana','picareta-cristal',1);
  mine(s);const events=run(s,10),missing=events.filter(e=>e.type==='items.missing');
  assert.equal(missing.length,1,'avisa qual ferramenta falta');
  assert.deepEqual(missing[0].items,[{item:'picareta-bronze',count:1}]);
  assert.equal(s.state().orders[0].status,'active','fica esperando, não desiste na hora');
  s.changeItem('ana','picareta-bronze',1);
  run(s,60);
  assert.equal(s.state().orders[0].status,'done','com a de bronze o gelo quebra');
});

test('without any tool for a work of step 3, it asks for the crystal one, not the stone one',()=>{
  const r=rules() as any;r.objectTypes[0].interactions[0].toolFrom=3;
  const s=new Simulation(project(),r,undefined);
  s.changeItem('ana','picareta',1);
  mine(s);const missing=run(s,10).filter(e=>e.type==='items.missing');
  assert.deepEqual(missing[0].items,[{item:'picareta-cristal',count:1}]);
  s.changeItem('ana','picareta-ferro',1);run(s,10);
  assert.equal(s.state().orders[0].status,'active','a de ferro ainda não serve');
  s.changeItem('ana','picareta-cristal',1);run(s,60);
  assert.equal(s.state().orders[0].status,'done');
});
