import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';

const act=(id:string,more={})=>({id,label:id,work:3,requires:[],gives:[],effects:[],cooldown:0,...more});
const make=({hour=9,bench=true,energy=1000,food=1000,beds={'tag-banco':-150,'tag-saco':-50}}={})=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[{id:'a',name:'A',x:2,y:2},{id:'b',name:'B',x:16,y:12}];
  w.project.scene.objects=[...(bench?[{id:'banco-1',type:'tag-banco',x:10,y:4}]:[]),...[4,6,8,12].map(x=>({id:'pedra-'+x,type:'pedra',x,y:7})),{id:'arbusto',type:'arbusto',x:3,y:4}];
  w.project.settings={...w.project.settings,control:'none'} as typeof w.project.settings;
  w.project.routine={startHour:hour,dayLengthMs:24*60*60000};
  w.project.economy=undefined;
  w.project.daily={places:{},routines:{a:{wake:6,sleep:22,rain:'stay',woken:'upset',periods:[{from:6,activities:[{label:'Passeio',at:[],stay:5}]}]}}};
  w.rules={schemaVersion:1,attributes:[{id:'energy',max:1000,initial:energy,perTick:-1},{id:'food',max:1000,initial:food,perTick:-1}],
    objectTypes:[{id:'pedra',label:'Pedra',interactions:[act('bater')]},{id:'arbusto',label:'Arbusto',interactions:[act('pegar',{gives:[{item:'fruta',count:3}]})]},
      {id:'tag-banco',label:'Banco',interactions:[act('descansar')]},{id:'tag-saco',label:'Saco',interactions:[act('descansar')]}],
    autonomy:[],needs:{energy:'energy',food:'food',rest:{objectType:'tag-banco',interaction:'descansar',beds}}} as typeof w.rules;
  const g=new Game(w.project,w.rules);g.sim.foods={fruta:[{attribute:'food',delta:500}]};return g;
};
const run=(g:Game,n:number,until=()=>false)=>{let i=0;for(;i<n&&!until();i++)g.tick();return i;};
const where=(g:Game,id='a')=>{const e=g.sim.state().world.entities.find(e=>e.id===id)!;return [e.x,e.y];};
const ids=(g:Game)=>g.tasksOf('a').map(t=>t.id);

test('three tasks queue up, a fourth is refused, and they are done in order',()=>{
  const g=make();for(const x of [4,6,8])g.useObject('a','pedra-'+x,'bater');
  assert.throws(()=>g.useObject('a','pedra-12','bater'),/cheia/);
  assert.deepEqual(g.tasksOf('a').map(t=>[t.now,t.left]),[[true,1],[false,1],[false,1]]);
  const [first,second,third]=ids(g);
  run(g,300,()=>ids(g).length<3);assert.deepEqual(ids(g),[second,third]);assert.ok(first);
  run(g,300,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
});
test('a task can be done first, moved and cancelled, and all of it is saved',()=>{
  const g=make();for(const x of [4,6,8])g.useObject('a','pedra-'+x,'bater');
  const [a,b,c]=ids(g);g.moveTask('a',c,0);assert.deepEqual(ids(g),[c,a,b]);
  run(g,2);const doing=g.sim.state().orders.find(o=>o.status==='active')!;assert.equal(doing.input.kind==='interact'&&doing.input.objectId,'pedra-8');
  g.cancelTask('a',a);assert.deepEqual(ids(g),[c,b]);
  const again=new Game(g.project,g.rules,g.save());assert.deepEqual(ids(again),[c,b]);
  run(again,400,()=>!ids(again).length);assert.deepEqual(ids(again),[]);
});
test('with tasks it neither eats what it carries nor rests; free, it does both',()=>{
  const g=make({food:200,energy:200});g.sim.changeItem('a','fruta',2);
  for(const x of [4,6,8])g.useObject('a','pedra-'+x,'bater');
  run(g,300,()=>{assert.equal(g.sim.eating('a'),undefined);assert.ok(!g.sim.condition('a')!.resting);return !ids(g).length;});
  assert.deepEqual(ids(g),[]);
  run(g,20,()=>!!g.sim.eating('a'));assert.ok(g.sim.eating('a'));
  run(g,200,()=>!!g.sim.condition('a')!.resting);assert.ok(g.sim.condition('a')!.resting);
});
test('let off to eat, it eats, and then goes on with the tasks',()=>{
  const g=make({food:200});g.useObject('a','pedra-12','bater');assert.ok(g.wantsBreak('a'));
  g.sim.changeItem('a','fruta',1);g.takeBreak('a');assert.ok(g.onBreak('a'));
  run(g,60,()=>!!g.sim.eating('a'));assert.ok(g.sim.eating('a'));
  run(g,200,()=>!g.onBreak('a'));assert.ok(!g.onBreak('a'));
  run(g,200,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
});
test('food given in the middle of the work is eaten and the work goes on',()=>{
  const g=make({food:200});g.useObject('a','pedra-12','bater');g.sim.give('a','fruta',[{attribute:'food',delta:500}]);
  assert.ok(g.sim.eating('a'));run(g,300,()=>!ids(g).length);assert.deepEqual(ids(g),[]);assert.ok(g.sim.condition('a')!.food>.5);
});
test('at the end of its strength the tasks are kept and go on after the rest',()=>{
  const g=make({energy:6});g.useObject('a','pedra-12','bater');g.useObject('a','pedra-4','bater');
  run(g,40,()=>g.sim.condition('a')!.exhausted);assert.equal(g.tasksOf('a')[0].stuck,'sleep');assert.equal(ids(g).length,2);
  run(g,900,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
});
test('starving, it stops until fed and keeps the tasks; free, it looks for food itself',()=>{
  const g=make({food:4});g.useObject('a','pedra-12','bater');
  run(g,40,()=>g.sim.condition('a')!.starving);assert.equal(g.tasksOf('a')[0].stuck,'food');run(g,60);assert.ok(g.sim.condition('a')!.starving);
  g.sim.give('a','fruta',[{attribute:'food',delta:500}]);run(g,300,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
  const h=make({food:4});run(h,200,()=>!h.sim.condition('a')!.starving&&h.sim.condition('a')!.food>.3);assert.ok(h.sim.condition('a')!.food>.3);
});
test('sent to rest, it goes now and takes the tasks up again afterwards',()=>{
  const g=make({energy:800});g.useObject('a','pedra-4','bater');run(g,2);g.useObject('a','banco-1','descansar');
  run(g,60,()=>!!g.sim.condition('a')!.resting);assert.deepEqual(where(g),[10,4]);assert.equal(g.tasksOf('a')[0].action,'descansar');assert.equal(ids(g).length,2);
  run(g,400,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
});
test('with nothing to sleep on it stays up and cross, and goes to bed as soon as there is something',()=>{
  const g=make({hour:23,bench:false,energy:600});run(g,60);
  assert.ok(g.sleepless('a'));assert.ok(!g.characters().find(c=>c.id==='a')!.label.startsWith('Dormindo'));
  const before=g.sim.condition('a')!;run(g,60);assert.ok(g.sim.condition('a')!.energy<=before.energy);assert.ok(g.sim.state().agents.a.attributes.upset>0);
  const h=make({hour:23,energy:600});run(h,120);
  assert.deepEqual(where(h),[10,4]);assert.ok(!h.sleepless('a'));assert.equal(h.characters().find(c=>c.id==='a')!.label,'Dormindo');
});
test('the best bed free is taken, and how one wakes depends on it',()=>{
  const w=make({hour:23,bench:true});w.project.scene.objects!.push({id:'saco',type:'tag-saco',x:14,y:2});
  const g=new Game(w.project,w.rules);run(g,120);assert.deepEqual(where(g),[14,2]);
  // A short night: down at 5 and up at 6.
  const mood=(comfort:number)=>{const q=make({hour:5,beds:{'tag-banco':comfort} as never});q.project.routine={startHour:5,dayLengthMs:24*60000};q.project.scene.entities[0]={id:'a',name:'A',x:10,y:4};
    const n=new Game(q.project,q.rules);run(n,400,()=>n.hour>=6.05);return Number(n.sim.state().agents.a.states.m_bed??0);};
  assert.ok(mood(-150)<0);assert.ok(mood(200)>0);
});
test('tired with nowhere to rest: takes no work until there is something',()=>{
  const g=make({bench:false,energy:200});run(g,2);assert.throws(()=>g.useObject('a','pedra-4','bater'),/sem lugar para descansar/);
  const e=g.sim.condition('a')!.energy;run(g,100);assert.ok(g.sim.condition('a')!.energy<=e);
});
test('set free, it keeps its tasks until told to go on or given another',()=>{
  const g=make();g.useObject('a','pedra-12','bater');g.useObject('a','pedra-8','bater');run(g,2);g.release('a');
  run(g,200);assert.equal(ids(g).length,2);assert.ok(g.released('a'));
  const again=new Game(g.project,g.rules,g.save());assert.ok(again.released('a'));again.endBreak('a');run(again,400,()=>!ids(again).length);assert.deepEqual(ids(again),[]);
  g.useObject('a','pedra-4','bater');assert.ok(!g.onBreak('a'));run(g,500,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
});
test('a task blocked without its tool expires and the next task starts',()=>{
  const g=make();g.sim.rules.tools={bater:'martelo'};
  g.useObject('a','pedra-4','bater');g.useObject('a','arbusto','pegar');
  const [first,second]=ids(g);
  run(g,99);assert.deepEqual(ids(g),[first,second]);
  assert.equal(g.tasksOf('a')[0].stuck,'missing');
  run(g,30,()=>ids(g).length<2);assert.deepEqual(ids(g),[second]);
  run(g,200,()=>!ids(g).length);assert.deepEqual(ids(g),[]);
});
