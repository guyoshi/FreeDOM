import test from 'node:test';
import assert from 'node:assert/strict';
import {Simulation,BLOCKED_WAIT_TICKS} from '../packages/core/simulation.ts';
import {withTagRules} from '../packages/core/tags.ts';
import {BAG_SLOTS} from '../packages/core/fishing.ts';
import type {Stock} from '../packages/core/storage.ts';

/** 12 by 3; `wall` closes the column at x=6, between the resident and what is to its right. */
const project=(wall=false)=>({schemaVersion:1,id:'t',title:'T',scene:{id:'m',width:12,height:3,tileSize:48,tiles:Array(36).fill(''),
  blocked:wall?[0,1,2].map(y=>({x:6,y})):[],entities:[{id:'ana',name:'Ana',x:4,y:1}],objects:[{id:'pedra',type:'rock',x:0,y:1}]}});
const rules=()=>withTagRules({schemaVersion:1,attributes:[],
  objectTypes:[{id:'rock',label:'Pedra',interactions:[{id:'mine',label:'Minerar',work:5,requires:[],gives:[],effects:[],cooldown:0}]}],
  autonomy:[],tools:{mine:'picareta'}});
const store=(count:number,...spots:{x:number;y:number;w:number;h:number}[])=>{
  const items:Record<string,number>={picareta:count};
  const stock:Stock={count:i=>items[i]??0,accepts:()=>true,add:(i,d)=>{items[i]=(items[i]??0)+d;},spots:()=>spots};
  return {items,stock};
};
const mine=(s:Simulation)=>s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:100});
const run=(s:Simulation,n:number)=>Array.from({length:n},()=>s.tick()).flat();

test('with a better tool in the bag the better one is used, with its own uses',()=>{
  const r=rules() as any;r.wear={uses:60,pace:50,repair:{item:'madeira',count:1}};r.toolLevels={mine:[{item:'picareta-ferro',uses:3}]};
  const s=new Simulation(project(),r,undefined);s.changeItem('ana','picareta',1);s.changeItem('ana','picareta-ferro',1);
  mine(s);run(s,40);
  assert.equal(s.state().orders[0].status,'done');
  assert.equal(s.state().agents.ana.wear?.['picareta-ferro']??0,1);
  assert.equal(s.state().agents.ana.wear?.['picareta']??0,0);
});
test('fetches the tool from the nearest warehouse and does the task',()=>{
  const {items,stock}=store(1,{x:11,y:0,w:1,h:1},{x:7,y:0,w:1,h:1}),s=new Simulation(project(),rules(),undefined,stock);
  mine(s);let far=0;
  for(let i=0;i<60;i++){s.tick();far=Math.max(far,s.state().world.entities[0].x);}
  assert.equal(items.picareta,0);assert.equal(s.state().agents.ana.inventory.picareta,1);
  assert.ok(far<=7,'went past the nearest one');
  assert.equal(s.state().orders[0].status,'done');
});
test('with one warehouse closed off it uses the one it can reach',()=>{
  const {items,stock}=store(1,{x:8,y:1,w:1,h:1},{x:1,y:0,w:1,h:1}),s=new Simulation(project(true),rules(),undefined,stock);
  mine(s);run(s,60);assert.equal(items.picareta,0);assert.equal(s.state().orders[0].status,'done');
});
test('with no way to the warehouse it says so, searches only now and then and takes another order',()=>{
  const {stock}=store(1,{x:9,y:1,w:1,h:1});let asked=0;const spots=stock.spots!;stock.spots=()=>{asked++;return spots();};
  const s=new Simulation(project(true),rules(),undefined,stock);
  mine(s);const events=run(s,BLOCKED_WAIT_TICKS-1);
  assert.equal(events.filter(e=>e.type==='items.missing').length,1);
  assert.equal(s.activity('ana').label,'Sem caminho até o armazém');assert.equal(s.activity('ana').state,'idle');
  assert.ok(asked>0);
  s.order({kind:'move',agentId:'ana',x:2,y:0,priority:100});run(s,20);
  assert.deepEqual([s.state().world.entities[0].x,s.state().world.entities[0].y],[2,0]);
});
test('a full bag is said, and making room lets it go on',()=>{
  const {items,stock}=store(1,{x:7,y:0,w:1,h:1}),s=new Simulation(project(),rules(),undefined,stock);
  for(let i=0;i<BAG_SLOTS;i++)s.changeItem('ana','item-'+i,1);mine(s);run(s,20);
  assert.equal(s.activity('ana').label,'Mochila cheia, sem espaço para a ferramenta');assert.equal(items.picareta,1);
  s.changeItem('ana','item-0',-1);run(s,60);
  assert.equal(items.picareta,0);assert.equal(s.state().orders[0].status,'done');
});
test('without the tool anywhere it waits with the balloon, and works once it gets one in time',()=>{
  const {stock}=store(0),s=new Simulation(project(),rules(),undefined,stock);
  mine(s);run(s,BLOCKED_WAIT_TICKS-1);assert.equal(s.activity('ana').label,'Esperando ferramenta');
  s.changeItem('ana','picareta',1);run(s,60);assert.equal(s.state().orders[0].status,'done');
});
test('a blocked order expires after the wait and the next order goes on',()=>{
  const {stock}=store(0),s=new Simulation(project(),rules(),undefined,stock);
  mine(s);s.order({kind:'move',agentId:'ana',x:2,y:0,priority:100});
  run(s,BLOCKED_WAIT_TICKS-1);assert.equal(s.state().orders[0].status,'active');
  run(s,1);assert.equal(s.state().orders[0].status,'failed');
  assert.equal(s.state().orders[0].reason,'espera esgotada');
  run(s,20);assert.deepEqual([s.state().world.entities[0].x,s.state().world.entities[0].y],[2,0]);
  assert.equal(s.state().orders[1].status,'done');
});
test('an order the player gave that gives up says who, what was missing and how many left with it',()=>{
  const {stock}=store(0),s=new Simulation(project(),rules(),undefined,stock);
  mine(s);mine(s);/* the equal step waiting behind leaves at the same instant */
  const events=run(s,BLOCKED_WAIT_TICKS);
  const gave=events.filter(e=>e.type==='order.failed'&&e.unmet);
  assert.equal(gave.length,1,'only the order being worked on reports the giving up');
  assert.deepEqual(gave[0].type==='order.failed'?gave[0].unmet:undefined,{entityId:'ana',items:[{item:'picareta',count:1}],dropped:2});
  assert.deepEqual(s.state().orders.map(o=>o.status),['failed','failed']);
});
test('routine work that gives up stays silent',()=>{
  const {stock}=store(0),s=new Simulation(project(),rules(),undefined,stock);
  s.order({kind:'interact',agentId:'ana',objectId:'pedra',interaction:'mine',priority:50},undefined,true);
  const events=run(s,BLOCKED_WAIT_TICKS);
  assert.equal(events.some(e=>e.type==='order.failed'&&e.unmet),false);
});
