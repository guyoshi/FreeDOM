import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation} from '../packages/core/simulation.ts';
import {withTagRules} from '../packages/core/tags.ts';
import {furniturePack} from '../packages/core/furniture-art.ts';

const project={schemaVersion:1,id:'t',title:'T',packs:[furniturePack],scene:{id:'m',width:8,height:3,tileSize:48,tiles:Array(24).fill(''),blocked:[],
  entities:[{id:'ana',name:'Ana',x:0,y:1}],objects:[{id:'banco-1',type:'tag-banco',x:5,y:1},{id:'pedra',type:'rock',x:0,y:0}]}};
const rules=(food=1000,energy=1000)=>withTagRules({schemaVersion:1,
  attributes:[{id:'energy',max:1000,initial:energy,perTick:-1},{id:'food',max:2000,initial:food,perTick:-1}],
  objectTypes:[{id:'rock',label:'Pedra',interactions:[{id:'mine',label:'Minerar',work:500,requires:[],gives:[],effects:[],cooldown:0}]},
    {id:'tag-banco',label:'Banco',interactions:[{id:'descansar',label:'Descansar',work:1,requires:[],gives:[],effects:[],cooldown:0}]}],
  autonomy:[],needs:{energy:'energy',food:'food',rest:{objectType:'tag-banco',interaction:'descansar'}}});
const meal=[{attribute:'food',delta:900}];
const run=(s:Simulation,n:number)=>{for(let i=0;i<n;i++)s.tick();};
const where=(s:Simulation)=>s.state().world.entities[0];

test('a tired idle character walks to the bench, sits and recovers',()=>{
  const s=new Simulation(project,rules(1000,200));
  run(s,20);
  assert.deepEqual([where(s).x,where(s).y],[5,1]);
  assert.equal(s.condition('ana')!.resting,true);
  run(s,200);
  assert.ok(s.condition('ana')!.energy>.85);
  assert.equal(s.activity('ana').label,'');
});
test('the energy bar stops on the way to the bench',()=>{
  const s=new Simulation(project,rules(1000,200));
  run(s,4);assert.equal(s.state().agents.ana.attributes.energy,200);
});
test('a starving character drops the work and refuses until fed',()=>{
  const s=new Simulation(project,rules(5,1000));
  s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
  run(s,10);
  assert.equal(s.condition('ana')!.starving,true);
  assert.equal(s.activity('ana').label,'Pedindo comida');
  assert.throws(()=>s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100}),/fome/);
  const before=s.condition('ana')!;
  s.give('ana','bread',meal);
  assert.equal(s.condition('ana')!.starving,false);
  run(s,8);
  assert.equal(s.condition('ana')!.starving,false);
  assert.ok(s.condition('ana')!.food>0);
  assert.ok(s.condition('ana')!.mood>before.mood&&s.condition('ana')!.trust>before.trust);
  s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
});
test('an exhausted character stops at once, rests alone and loses trust',()=>{
  const s=new Simulation(project,rules(1500,3));
  s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
  run(s,6);
  assert.equal(s.condition('ana')!.exhausted,true);
  assert.ok(s.condition('ana')!.trust<.5);
  run(s,100);
  assert.equal(s.condition('ana')!.exhausted,false);
});
test('presents raise mood and trust; food is refused when full',()=>{
  const s=new Simulation(project,rules(2000,1000));
  assert.throws(()=>s.give('ana','bread',meal),/fome/);
  const before=s.condition('ana')!;s.give('ana','flor');
  assert.ok(s.condition('ana')!.mood>before.mood&&s.condition('ana')!.trust>before.trust);
});
test('each character can get tired and hungry at its own pace',()=>{
  const r=rules();r.needs!.traits={ana:{food:200}};
  const s=new Simulation(project,r);run(s,10);
  assert.equal(s.state().agents.ana.attributes.food,980);
});
test('the refusal of an exhausted character tells whether there is somewhere to rest',()=>{
  const ask=(s:Simulation)=>()=>s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
  const bare=structuredClone(project);bare.scene.objects=bare.scene.objects.filter(o=>o.id==='pedra');
  const none=new Simulation(bare,rules(1500,3));run(none,1);
  assert.throws(ask(none),/sem lugar para descansar/);assert.equal(none.condition('ana')!.nowhereToRest,true);
  const some=new Simulation(project,rules(1500,3));ask(some)();run(some,6);
  assert.throws(ask(some),/Deixe descansar/);assert.equal(some.condition('ana')!.nowhereToRest,false);
});

test('a solid bench is still sat on: beside it first, then on it, recovering',()=>{
  const solid=structuredClone(project);solid.scene.blocked=[{x:5,y:1}] as never;
  const s=new Simulation(solid,rules(1000,200));
  s.order({kind:'interact',agentId:'ana',objectId:'banco-1',interaction:'descansar',priority:100});
  run(s,30);
  assert.deepEqual([where(s).x,where(s).y],[5,1]);
  assert.equal(s.condition('ana')!.resting,true);
  const before=s.condition('ana')!.energy;run(s,60);
  assert.ok(s.condition('ana')!.energy>before);
});
