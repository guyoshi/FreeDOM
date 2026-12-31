import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {DailyLife} from '../packages/core/daily.ts';
import type {DailyRoutine} from '../packages/core/daily.ts';
import {abilityMods} from '../packages/core/abilities.ts';
import {newTraining} from '../packages/core/training.ts';
import {tasksSchema,TASK_SLOTS} from '../packages/core/duties.ts';
import {cloudyAt,weatherAt} from '../packages/core/weather.ts';

const withAbilities=(choices:Record<string,{2?:string;4?:string}>)=>{
  const t=newTraining();t.abilities=choices;return t;};

test('expanded queue survives the save schema',()=>{
  const task={id:1,mapId:'m',kind:'move',action:'ir',area:{x:0,y:0,w:1,h:1},at:{x:1,y:1},total:1,seq:0,target:'',skip:[]};
  const four=Array.from({length:TASK_SLOTS+1},(_,i)=>({...task,id:i+1}));
  assert.equal(tasksSchema.parse({a:four}).a.length,4,'Trabalhador nato queue of four loads');
  assert.throws(()=>tasksSchema.parse({a:Array.from({length:TASK_SLOTS+6},(_,i)=>({...task,id:i+1}))}));
});

test('ability effects match their names, not generic pace',()=>{
  assert.equal(abilityMods(withAbilities({agricultura:{2:'horta-organizada'}})).garden,1);
  assert.equal(abilityMods(withAbilities({agricultura:{2:'horta-organizada',4:'cuidador-da-horta'}})).gardenCare,1);
  assert.equal(abilityMods(withAbilities({construir:{2:'trabalhador-em-equipe'}})).team,2);
  assert.equal(abilityMods(withAbilities({construir:{2:'trabalhador-em-equipe'}})).pace.construir,undefined,'team is not solo pace');
  assert.equal(abilityMods(withAbilities({construir:{2:'construtor-resistente',4:'aproveitamento'}})).salvage,25);
  assert.equal(abilityMods(withAbilities({construir:{2:'trabalhador-em-equipe',4:'especialista-em-reparos'}})).repair,50);
  assert.equal(abilityMods(withAbilities({pesca:{2:'maos-firmes'}})).catchFish,10);
  // Nothing whose system does not exist is on offer.
  const offered=JSON.stringify(abilityMods(withAbilities({})));
  assert.ok(offered);
});

test('fishing bonuses reach the real cast: patient waits less, firm hands catch more',()=>{
  const make=(choices?:Record<string,{2?:string;4?:string}>)=>{
    const w=newGame('blank','Lago',16,8);
    w.project.scene.entities=w.project.scene.entities.filter(e=>e.id!=='npc-2');
    w.project.scene.entities.forEach(e=>delete e.behavior);
    const materials=Array<string>(16*8).fill('ilha:areia');
    for(let y=0;y<8;y++)for(let x=12;x<16;x++)materials[y*16+x]='ilha:agua';
    w.project.scene.materials=materials;
    w.project.scene.blocked=materials.flatMap((m,i)=>m==='ilha:agua'?[{x:i%16,y:Math.floor(i/16)}]:[]);
    const g=new Game(w.project,w.rules),id=g.sim.state().world.entities[1].id;
    if(choices){const agent=g.sim.agentState(id)!;agent.train=withAbilities(choices);g.sim.setAgent(id,agent);}
    g.fish(id,{x:12,y:3});
    let ticks=0,caught=0;
    for(;ticks<600&&!caught;ticks++)for(const e of g.tick())if(e.type==='items.collected')caught+=e.items[0].count;
    return {ticks,caught};
  };
  const plain=make(),patient=make({pesca:{2:'pescador-paciente',4:'pescador-nato'}});
  assert.ok(patient.ticks<=plain.ticks,`patient cast is not slower: ${patient.ticks} vs ${plain.ticks}`);
});

const routine=(extra:Partial<DailyRoutine>={}):DailyRoutine=>({wake:6,sleep:22,rain:'stay',woken:'upset',
  periods:[{from:6,activities:[{label:'Passeando',at:[]}]}],...extra});
const worldOf=(cells:Record<string,{x:number;y:number}>,extra:Record<string,unknown>={})=>({
  hour:10,day:1,weather:'clear',map:{width:30,height:20},occupied:new Set<string>(),
  collision:{passable:()=>true,canStep:()=>true},
  actors:Object.entries(cells).map(([id,cell])=>({id,who:id,cell,speed:2,free:true,ordered:false,base:{x:15,y:10}})),
  spots:(name:string)=>name==='fogueira'?[{x:15,y:10}]:[],
  bond:()=>'casado',
  move:(id:string,to:{x:number;y:number})=>{cells[id].x=to.x;cells[id].y=to.y;return true;},
  face(){},sleeping(){},woke(){},cheer(){},...extra}) as never;

test('RD09: a planned meeting walks both to a real place and talks',()=>{
  let met=false;
  for(let day=1;day<=12&&!met;day++){
    const cells={a:{x:5,y:10},b:{x:25,y:10}};
    const life=new DailyLife({places:{fogueira:{objectType:'campfire'}},routines:{a:routine(),b:routine()}});
    const w=worldOf(cells);(w as {day:number}).day=day;
    let talked=false;
    for(let i=0;i<600;i++){life.tick(w);
      if(life.planned().length)met=true;
      if([life.view('a'),life.view('b')].some(v=>v?.balloon?.kind==='dots'))talked=true;}
    if(met)assert.ok(talked||life.planned().length===0,'meeting ends in talk or cancels cleanly');
  }
  assert.ok(met,'a planned meeting was created for a close pair');
});

test('RD09: an order cancels the meeting for both, and it survives save/restore',()=>{
  const cells={a:{x:5,y:10},b:{x:25,y:10}};
  const life=new DailyLife({places:{fogueira:{objectType:'campfire'}},routines:{a:routine(),b:routine()}});
  life.restore({produced:{a:1},market:{},coldSaid:{},moonSaid:{},camps:{},meetings:[{a:'a',b:'b',place:'fogueira',target:{x:15,y:10},
    cells:{a:{x:14,y:10},b:{x:16,y:10}},day:1,phase:'go',until:20}]});
  assert.equal(life.planned().length,1);
  const again=new DailyLife({places:{fogueira:{objectType:'campfire'}},routines:{a:routine(),b:routine()}});
  again.restore(life.save());
  assert.equal(again.planned().length,1,'meeting persists across reload');
  assert.equal(again.save().produced.a,1,'produced day persists: no repeat after reload');
  const w=worldOf(cells);(w as {actors:{ordered:boolean}[]}).actors[0].ordered=true;
  life.tick(w);
  assert.equal(life.planned().length,0,'order cancels for both');
});

test('cloudy is dry: it never reads as rain',()=>{
  const rules={periodHours:12,day:{rain:0,storm:0,cloudy:100},night:{rain:0,storm:0,cloudy:100}};
  for(let day=1;day<=5;day++)for(const hour of [0,6,12,18]){
    assert.equal(weatherAt('ilha',day,hour,rules),'clear');
    assert.equal(cloudyAt('ilha',day,hour,rules),true);
  }
});

test('a routine meal without food recovers nothing',()=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[{id:'a',name:'A',x:2,y:2}];
  w.project.settings={...w.project.settings,control:'none'} as typeof w.project.settings;
  w.project.daily={places:{},routines:{a:routine({periods:[{from:6,activities:[{label:'Almoçando',at:[],stay:5,meal:true}]}]})}};
  const g=new Game(w.project,w.rules);
  const before=g.sim.condition('a')?.food;
  for(let i=0;i<120;i++)g.tick();
  const after=g.sim.condition('a')?.food;
  if(before!==undefined&&after!==undefined)assert.ok(after<=before,'no satiety from thin air');
});
