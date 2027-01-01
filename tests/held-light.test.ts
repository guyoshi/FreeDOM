import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';
import {newGame} from './fixtures/island-game.ts';
import {HELD_LAMP_PATTERN,HELD_LAMP_BIT_MS,heldLampFault,heldLampStrength,heldLightPulse,lampLevel} from '../packages/core/lighting.ts';

const SUN={dawn:5.5,dusk:21};

test('the held light breathes in a gentle band and rests with reduced motion',()=>{
  for(let ms=0;ms<60000;ms+=37){
    const v=heldLightPulse(ms,1.7);
    assert.ok(v>.9&&v<1.1,'pulse stays gentle: '+v);
  }
  assert.equal(heldLightPulse(12345,1.7,true),1);
  assert.notEqual(heldLightPulse(0),heldLightPulse(900),'it does move');
});

test('the fault pattern is exactly the one asked for, repeating, zeros truly dark',()=>{
  assert.equal(HELD_LAMP_PATTERN,'11111111101010101100010010010000001001000101011');
  // Find a fault and walk through two whole repeats of it.
  let found:{key:string;day:number;hour:number}|undefined;
  outer:for(let day=1;day<90;day++)for(let hour=21.6;hour<29;hour+=.01){
    if(heldLampFault('ana',day,hour%24,SUN)){found={key:'ana',day,hour:hour%24};break outer;}
  }
  assert.ok(found,'a fault happens some night');
  const fault=heldLampFault(found!.key,found!.day,found!.hour,SUN)!;
  const hourAt=(elapsedMs:number)=>found!.hour+(elapsedMs-fault.elapsedMs)/60000;
  const bits:string[]=[];
  for(let bit=0;bit<HELD_LAMP_PATTERN.length*2;bit++){
    const at=fault.elapsedMs+bit*HELD_LAMP_BIT_MS+1;
    // The fault lasts .3 game hours: 18000 presentation ms at the default day.
    if(at>=18000)break;
    bits.push(heldLampStrength(found!.key,found!.day,hourAt(at),0,{sun:SUN})>0?'1':'0');
  }
  const start=Math.floor(fault.elapsedMs/HELD_LAMP_BIT_MS)%HELD_LAMP_PATTERN.length;
  const expected=HELD_LAMP_PATTERN.repeat(3).slice(start,start+bits.length);
  assert.equal(bits.join(''),expected,'pattern repeats bit for bit');
  assert.ok(bits.includes('0'),'zeros really go dark');
});

test('the fault is rare, once a night, and the same after a reload',()=>{
  let nights=0;
  for(let day=1;day<=365;day++){
    let active=0;
    for(let hour=0;hour<24;hour+=.02)if(heldLampFault('ana',day,hour,SUN))active++;
    if(active)nights++;
    assert.ok(active<=16,'one short fault per night at most: '+active);
  }
  assert.ok(nights>0&&nights<365*.2,'rare: '+nights+' nights in a year');
  const a=heldLampFault('ana',40,23,SUN),b=heldLampFault('ana',40,23,SUN);
  assert.deepEqual(a,b,'deterministic per carrier and night');
  // Reduced motion: a soft weakening, never a flash to black.
  let soft=0;
  for(let day=1;day<90&&!soft;day++)for(let hour=21.6;hour<29;hour+=.01){
    const v=heldLampStrength('ana',day,hour%24,0,{sun:SUN,reduced:true});
    if(v<.9){soft=v;assert.ok(v>.4,'soft, not dark: '+v);}
  }
  assert.ok(soft,'the fault still shows, softened');
});

/** Ana outdoors at night with a lantern in the bag; Bia has none. */
function make(hour=22){
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[{id:'ana',name:'Ana',x:2,y:2},{id:'bia',name:'Bia',x:8,y:8}];
  w.project.settings={...w.project.settings,control:'none',sky:{dayNight:true,...SUN}} as typeof w.project.settings;
  w.project.routine={startHour:hour,dayLengthMs:24*60000};
  const routine={wake:6,sleep:23.9,rain:'stay' as const,woken:'upset' as const,
    periods:[{from:6,activities:[{label:'Na praça',at:[],stay:60}]}]};
  w.project.daily={places:{},routines:{ana:routine,bia:routine}};
  w.project.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[
      {id:'madeira',name:'Madeira',icon:'🪵',category:'material'},
      {id:'sucata',name:'Sucata',icon:'⚙️',category:'material'},
      {id:'corda',name:'Corda',icon:'🪢',category:'material'},
      {id:'lampeao',name:'Lampeão',icon:'🏮',category:'crafted',price:70,
       description:'Luz de mão para andar à noite. Quem guarda na mochila segura ao escurecer.',
       heldLight:{radius:3,color:'#ffd28b',faultSay:'Opa, piscou.',
         faultSays:{ana:'Calma, lampeão. A árvore ali também está vendo isso.'}}}],
    inventory:{slots:10},warehouse:{slots:10}};
  w.rules.objectTypes=[...w.rules.objectTypes,{id:'tag-bancada',label:'Bancada',interactions:[
    {id:'fazer-lampeao',label:'Lampeão',work:20,recipe:true,givesTo:'agent',effects:[],cooldown:0,
     requires:[{item:'madeira',count:2},{item:'sucata',count:2},{item:'corda',count:1}],
     gives:[{item:'lampeao',count:1}],workVisual:{motion:'strike'}}]}] as never;
  const g=new Game(w.project,w.rules);
  g.sim.changeItem('ana','lampeao',1);
  return {w,g};
}

test('held only at night, outdoors, awake, with free hands',()=>{
  const {g}=make(22);
  assert.ok(lampLevel(22,SUN)>.9);
  const ana=g.characters().find(c=>c.id==='ana')!;
  assert.equal(ana.heldLight?.item,'lampeao','in the bag, held up at night');
  assert.equal(ana.heldLight?.radius,3);
  assert.equal(g.characters().find(c=>c.id==='bia')!.heldLight,undefined,'no lantern, no light');
  assert.equal(g.heldLightOf('ana','ana','casa-1',false),undefined,'inside the house it is put away');
  assert.equal(g.heldLightOf('ana','ana',undefined,true),undefined,'a work tool has the hands first');
  g.sim.asleep.add('ana');
  assert.equal(g.heldLightOf('ana','ana',undefined,false),undefined,'asleep, it is put away');
  g.sim.asleep.delete('ana');
  g.setClock(true,12,24*60000);
  assert.equal(g.characters().find(c=>c.id==='ana')!.heldLight,undefined,'by day it stays in the bag');
  g.setClock(true,22,24*60000);
  assert.ok(g.characters().find(c=>c.id==='ana')!.heldLight,'and comes back at night');
});

test('item and bench recipe enter the collection book by themselves',()=>{
  const {g}=make();
  const book=g.collectionBook();
  const item=book.find(e=>e.key==='item:lampeao')!;
  assert.ok(item&&item.group==='crafted'&&item.description.includes('mochila'));
  const recipe=book.find(e=>e.key==='recipe:fazer-lampeao')!;
  assert.ok(recipe,'the bench recipe is in the book');
  assert.equal(recipe.known,false);assert.equal(recipe.needs,undefined,'unknown recipe needs masked at the source');assert.equal(recipe.name,'???');
});

test('one line per fault, her own words, and an old save still loads',()=>{
  // Find Ana's fault night, then start the game inside it.
  let at:{day:number;hour:number}|undefined;
  outer:for(let day=1;day<365;day++)for(let hour=22;hour<23.5;hour+=.01){
    if(heldLampFault('ana',day,hour,SUN)){at={day,hour};break outer;}
  }
  assert.ok(at);
  const {w,g}=make(at!.hour);
  const save=g.save();
  save.world!.day=at!.day;save.hour=at!.hour;
  delete save.heldLampSaid; // an old save, from before the lantern existed
  const again=new Game(w.project,w.rules,save);
  again.sim.changeItem('ana','lampeao',1);
  let lines=0,was=false;
  for(let i=0;i<400;i++){
    again.tick();
    const balloon=again.characters().find(c=>c.id==='ana')!.balloon;
    const saying=balloon?.kind==='text'&&balloon.text?.includes('Calma, lampeão');
    if(saying&&!was)lines++;
    was=!!saying;
  }
  assert.equal(lines,1,'exactly one line for the fault');
  const saved=again.save();
  assert.equal(saved.heldLampSaid?.length,1,'and the save remembers it was said');
  const third=new Game(w.project,w.rules,saved);
  third.sim.changeItem('ana','lampeao',1);
  let repeats=0;was=false;
  for(let i=0;i<200;i++){
    third.tick();
    const balloon=third.characters().find(c=>c.id==='ana')!.balloon;
    const saying=balloon?.kind==='text'&&balloon.text?.includes('Calma, lampeão');
    if(saying&&!was)repeats++;
    was=!!saying;
  }
  assert.equal(repeats,0,'a reload inside the same fault does not say it again');
});
