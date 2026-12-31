import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';

const DAY=24*60_000,HOUR=DAY/24;
const rules={places:[{id:'fogueira',name:'Fogueira',icon:'🔥',objectType:'campfire',kinds:[{id:'historias',name:'Histórias',icon:'😄',says:['😄']}]}],
  refuse:{usual:0,sociable:0,reserved:0,friend:1,sociableTraits:[],reservedTraits:[],upsetUnder:0}};
const make=(extra:object={},start=18)=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[{id:'a',name:'A',x:2,y:2},{id:'b',name:'B',x:16,y:10},{id:'c',name:'C',x:4,y:10}];
  w.project.scene.objects=[{id:'fogo',type:'campfire',x:10,y:6}];
  w.project.settings={...w.project.settings,control:'none',gatherings:{...rules,...extra}} as unknown as typeof w.project.settings;
  w.project.routine={startHour:start,dayLengthMs:DAY};
  const routine={wake:6,sleep:23,rain:'stay' as const,woken:'upset' as const,periods:[{from:6,activities:[{label:'Passeando',at:[]}]}]};
  w.project.daily={places:{},routines:{a:routine,b:routine,c:routine}};
  if(!w.rules.objectTypes.some(t=>t.id==='campfire'))w.rules.objectTypes.push({id:'campfire',label:'Fogueira',interactions:[]});
  return {w,g:new Game(w.project,w.rules)};
};
const run=(g:Game,hours:number)=>{for(let i=0;i<hours*HOUR/300;i++)g.tick();};
const plan=(g:Game,day:number,hour:number,invited:string[])=>g.planGathering({x:10,y:6,place:'fogueira',kind:'historias',day,hour,invited});

test('um evento por vez, dentro do prazo e só onde há lugar',()=>{
  const {g}=make();
  assert.throws(()=>g.planGathering({x:1,y:1,place:'fogueira',kind:'historias',day:1,hour:20,invited:['a']}),/aqui/);
  assert.throws(()=>plan(g,1,17,['a']),/passou/);
  assert.throws(()=>plan(g,9,20,['a']),/Longe/);
  assert.throws(()=>plan(g,1,20,[]),/Convide/);
  assert.deepEqual(plan(g,3,20,['a','b']),{a:true,b:true});
  plan(g,2,19,['a','b','c']);
  assert.equal(g.gatheringView()!.next!.day,2,'planning again changes the one set');
  g.cancelGathering();assert.equal(g.gatheringView()!.next,undefined);
  assert.equal(g.gatheringView()!.firstDay,1,'a cancelled one does not count');
});
test('reúne quem aceitou, e o próximo só 3 dias depois',()=>{
  const {w,g}=make();
  plan(g,1,20,['a','b']);
  run(g,.5);assert.equal(g.gatheringView()!.next!.phase,'waiting');
  run(g,1);assert.equal(g.gatheringView()!.next!.phase,'soon');
  run(g,1.5);
  const at=(id:string)=>g.characters().find(c=>c.id===id)!,near=(id:string)=>Math.max(Math.abs(at(id).x-10),Math.abs(at(id).y-6));
  assert.equal(g.gatheringView()!.next!.phase,'now');
  assert.ok(near('a')<=4&&near('b')<=4,`a ${near('a')}, b ${near('b')}`);
  assert.equal(g.activityOf('a'),'Histórias');
  assert.throws(()=>g.cancelGathering(),/começou/);
  const saved=g.save(),again=new Game(w.project,w.rules,JSON.parse(JSON.stringify(saved)));
  assert.equal(again.gatheringView()!.next!.phase,'now','survives saving');
  run(g,1.5);
  assert.equal(g.gatheringView()!.next,undefined);
  assert.equal(g.gatheringView()!.firstDay,4);
  assert.ok(g.friendship('a','b')!==0,'time together counts for their friendship');
  assert.throws(()=>plan(g,2,20,['a']),/cedo/);
});

test('respostas do convite aparecem um balão de cada vez',()=>{
  const {g}=make();
  plan(g,1,20,['a','b','c']);
  const seen:string[]=[];let together=false;
  for(let i=0;i<160;i++){
    g.tick();
    const up=g.characters().filter(c=>c.balloon?.kind==='text'&&c.balloon.text==='✓');
    if(up.length>1)together=true;
    if(up[0]&&seen.at(-1)!==up[0].id)seen.push(up[0].id);
  }
  assert.equal(together,false,'never two answer balloons together');
  assert.deepEqual(seen,['a','b','c'],'each answers in turn');
});
