import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {withTagRules} from '../packages/core/tags.ts';
import {Game} from '../packages/core/game.ts';
import {asleepAt,periodAt} from '../packages/core/daily.ts';
import type {DailyRoutine} from '../packages/core/daily.ts';

const routine=(extra:Partial<DailyRoutine>={}):DailyRoutine=>({wake:6,sleep:22,rain:'stay',woken:'upset',periods:[{from:6,activities:[{label:'No banco',at:['banco'],stay:5}]}],...extra});
const make=(start:number,extra:Partial<DailyRoutine>={},bond='casado')=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[{id:'a',name:'A',x:2,y:2},{id:'b',name:'B',x:8,y:8}];
  w.project.scene.objects=[{id:'banco-1',type:'tag-banco',x:10,y:4}];
  w.project.settings={...w.project.settings,control:'none'} as typeof w.project.settings;
  w.project.routine={startHour:start,dayLengthMs:24*60*60000};
  w.project.daily={places:{banco:{objectType:'tag-banco'}},routines:{a:routine(extra),b:routine(extra)},bonds:{'a>b':bond,'b>a':bond}};
  return new Game(w.project,w.rules);
};
const run=(g:Game,n:number,see:()=>void=()=>{})=>{for(let i=0;i<n;i++){g.tick();see();}};
test('hours wrap past midnight',()=>{
  const r=routine({wake:11,sleep:4,periods:[{from:0,activities:[{label:'lua',at:[]}]},{from:18,activities:[{label:'fogo',at:[]}]}]});
  assert.ok(asleepAt(r,5));assert.ok(!asleepAt(r,23));assert.ok(!asleepAt(r,2));assert.equal(periodAt(r,2).activities[0].label,'lua');
});
test('friends meet and take turns with dotted balloons',()=>{
  const g=make(9),speakers:string[]=[];let both=false;
  run(g,900,()=>{const talking=g.characters().filter(c=>c.balloon?.kind==='dots');if(talking.length>1)both=true;
    if(talking[0]&&speakers.at(-1)!==talking[0].id)speakers.push(talking[0].id);});
  assert.ok(speakers.length>=4,'turns: '+speakers.join());assert.ok(!both,'one balloon at a time');
  assert.equal(g.bond('a','b').id,'casado');
});
test('enemies never stop to talk',()=>{
  const g=make(9,{},'desafeto');let dots=false;
  run(g,900,()=>{if(g.characters().some(c=>c.balloon))dots=true;});assert.ok(!dots);
});
test('at night they sleep, and an order wakes them',()=>{
  const g=make(23);run(g,200);
  assert.ok(g.characters().every(c=>c.balloon?.kind==='sleep'));assert.match(g.characters()[0].label,/Dormindo/);
  g.direct('a',{x:5,y:5});run(g,60);
  const a=g.characters().find(c=>c.id==='a')!;assert.ok(a.x!==5||a.y!==5||a.balloon?.kind==='sleep','goes, then sleeps again');
});
test('saved bonds are kept over the first ones',()=>{
  const g=make(9);g.setBond('a','b','rival');
  const again=new Game(g.project,g.rules,g.save());assert.equal(again.bond('a','b').id,'rival');
});

test('night pieces appear at dusk, leave at dawn and other drops stay after reloading',()=>{
  const w=newGame('blank','Praia',20,14);w.project.scene.materials=Array(280).fill('ilha:areia');
  w.project.scene.entities.forEach(e=>delete e.behavior);
  const prop=(id:string)=>({id,name:id,image:'i',x:0,y:0,w:1,h:1,footprint:{w:1,h:1},ground:true,solid:false,collision:'none'});
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  w.project.packs=[{format:'freedom-tileset',version:1,id:'m',name:'M',tileSize:48,character:{width:32,height:48},images:[{id:'i',src:png,columns:1,rows:1}],materials:[],props:[prop('lixo'),prop('concha')]}] as never;
  w.project.scene.packProps=[{id:'deixado',pack:'m',prop:'lixo',x:3,y:3}];
  w.project.settings={...w.project.settings,sky:{dayNight:true,dawn:5.5,dusk:21},renewal:{night:[{prop:'m:concha',on:'ilha:areia',perNight:5,max:5,glow:'#ffffff'}]}} as never;
  w.project.routine={startHour:20.9,dayLengthMs:24*3000};
  const g=new Game(w.project,w.rules),count=(p:string)=>g.map.packProps!.filter(x=>x.prop===p).length;
  assert.equal(count('concha'),0);run(g,3);assert.equal(count('concha'),5);assert.equal(g.glows().length,5);
  const again=new Game(g.project,g.rules,g.save());assert.equal(again.map.packProps!.length,6,'still there after reloading');
  run(g,100);assert.equal(g.takeBuried().length,0,'no crab rule, no crabs');assert.ok(g.hour>5.5&&g.hour<21);assert.equal(count('concha'),0);assert.equal(count('lixo'),1);assert.equal(g.glows().length,0);
});
test('tide money is taken by clicking and crabs bury what is left',()=>{
  const w=newGame('blank','Praia',20,14);w.project.scene.materials=Array(280).fill('ilha:areia');
  w.project.scene.entities.forEach(e=>delete e.behavior);
  const prop=(id:string)=>({id,name:id,image:'i',x:0,y:0,w:1,h:1,footprint:{w:1,h:1},ground:true,solid:false,collision:'none'});
  const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  w.project.packs=[{format:'freedom-tileset',version:1,id:'m',name:'M',tileSize:48,character:{width:32,height:48},images:[{id:'i',src:png,columns:1,rows:1}],materials:[],props:[prop('lixo'),prop('concha')]}] as never;
  w.project.scene.packProps=[{id:'deixado',pack:'m',prop:'lixo',x:3,y:3}];
  w.project.settings={...w.project.settings,sky:{dayNight:true,dawn:5.5,dusk:21},renewal:{night:[{prop:'m:concha',on:'ilha:areia',perNight:5,max:5,money:{currency:'shells',amount:2},crab:true}]}} as never;
  w.project.economy={currencies:[{id:'shells',name:'Conchas',icon:'c',initial:0}],items:[],warehouse:{slots:8},inventory:{slots:8}} as never;
  w.project.routine={startHour:20.9,dayLengthMs:24*3000};
  const g=new Game(w.project,w.rules),count=(p:string)=>g.map.packProps!.filter(x=>x.prop===p).length;
  assert.equal(count('concha'),0);run(g,3);assert.equal(count('concha'),5);assert.equal(g.glows().length,5);
  const shell=g.map.packProps!.find(p=>p.prop==='concha')!,before=g.save().store!.money.shells??0;
  assert.equal(g.pickMoney({x:3,y:3}),false,'rubbish is not money');assert.equal(g.pickMoney(shell),true);assert.equal(g.pickMoney(shell),false);
  assert.equal(g.save().store!.money.shells,before+2);assert.equal(count('concha'),4);
  run(g,100);assert.equal(count('concha'),0);assert.equal(g.takeBuried().length,4);assert.equal(g.takeBuried().length,0);
});
test('bedtime moves a little from night to night but never past the limit',async()=>{
  const {bedtime}=await import('../packages/core/daily.ts');
  const hours=new Set(Array.from({length:30},(_,day)=>bedtime(routine({sleep:1,lateBy:1}),'mira',day)));
  assert.ok(hours.size>1);for(const h of hours)assert.ok(h>=1&&h<=2,String(h));
});
test('they come out of the house again once the rain stops',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const life=new DailyLife({places:{},bonds:{},routines:{lina:routine({wake:6,sleep:23,rain:'home',periods:[{from:0,activities:[{label:'passeio',at:[]}]}]})}});
  const at={x:2,y:2},world=(weather:'clear'|'rain')=>({hour:12,day:1,weather,map:{width:10,height:10},occupied:new Set<string>(),
    collision:{passable:()=>true,canStep:()=>true},actors:[{id:'a',who:'lina',cell:at,speed:1,free:true,ordered:false,home:{cell:at,building:'casa'}}],
    spots:()=>[],bond:()=>undefined,move:()=>true,face(){},sleeping(){},woke(){},cheer(){}}) as never;
  life.tick(world('rain'));assert.equal(life.view('a')!.inside,'casa');
  life.tick(world('clear'));assert.equal(life.view('a')!.inside,undefined);
});

const night=(extra:{type:string;x:number;y:number}[],range?:number,start=23,routineExtra:Partial<DailyRoutine>={})=>{
  const w=newGame('blank','Vila',60,14);
  w.project.scene.entities=[{id:'a',name:'A',x:2,y:2}];
  w.project.scene.objects=extra.map((o,i)=>({id:'o'+i,...o}));
  w.project.settings={...w.project.settings,control:'none'} as typeof w.project.settings;
  w.project.routine={startHour:start,dayLengthMs:24*60*60000};
  w.project.daily={places:{banco:{objectType:'tag-banco'},fogueira:{objectType:'campfire'}},routines:{a:routine(routineExtra)},...(range?{nightRange:range}:{})};
  const rules=withTagRules({schemaVersion:1,attributes:[{id:'energy',max:1000,initial:1000,perTick:-1},{id:'food',max:2000,initial:2000,perTick:-1}],
    objectTypes:[{id:'tag-banco',label:'Banco',interactions:[{id:'descansar',label:'Descansar',work:1,requires:[],gives:[],effects:[],cooldown:0}]},{id:'campfire',label:'Fogueira',interactions:[]}],
    autonomy:[],needs:{energy:'energy',food:'food',rest:{objectType:'tag-banco',interaction:'descansar',beds:{'tag-banco':-150}}}});
  return new Game(w.project,rules);
};
test('a night without roof or fire is cold, takes mood and never trust',()=>{
  const g=night([{type:'tag-banco',x:8,y:2}]);const before=g.sim.condition('a')!;run(g,100);
  const c=g.sim.condition('a')!;assert.ok(c.cold);assert.equal(c.trust,before.trust);assert.ok(c.mood<before.mood);
  assert.match(g.characters()[0].label,/com frio/);
});
test('by the campfire the night is warm, and the bench beside it is chosen',()=>{
  const g=night([{type:'tag-banco',x:8,y:2},{type:'tag-banco',x:20,y:5},{type:'campfire',x:22,y:5}]);run(g,300);
  const a=g.characters()[0];assert.deepEqual([a.x,a.y],[20,5]);assert.ok(!g.sim.condition('a')!.cold);
});
test('a bed and a fire far away draw nobody at night',()=>{
  const g=night([{type:'tag-banco',x:50,y:2},{type:'campfire',x:52,y:2}],20);run(g,300);
  const a=g.characters()[0];assert.ok(a.x<20,'stays around: '+a.x);assert.ok(g.sim.condition('a')!.cold);
});
test('without a bed they wait the night by a campfire close enough',()=>{
  const g=night([{type:'campfire',x:14,y:5}]);run(g,300);
  const a=g.characters()[0];assert.ok(Math.max(Math.abs(a.x-14),Math.abs(a.y-5))<=1);assert.ok(!g.sim.condition('a')!.cold);
});

test('chatting to a tree happens beside it, in profile, with a dotted balloon',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const tree={x:5,y:5},cell={x:5,y:8};let facing='';
  const life=new DailyLife({places:{arvore:{art:'arvore'}},routines:{lina:routine({periods:[{from:0,activities:[{label:'Conversando com as árvores',at:['arvore'],chat:true,stay:30}]}]})}});
  const world={hour:7,day:1,weather:'clear',map:{width:12,height:12},occupied:new Set<string>(),
    collision:{passable:(p:{x:number;y:number})=>!(p.x===tree.x&&p.y===tree.y),canStep:()=>true},
    actors:[{id:'lino',who:'lina',cell,speed:2,free:true,ordered:false}],
    spots:()=>[tree],bond:()=>'conhecido',
    move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},
    face:(_id:string,dir:string)=>{facing=dir;},sleeping(){},woke(){},cheer(){}} as never;
  let dots=0,talkedFromAboveOrBelow=false;
  for(let i=0;i<160;i++){life.tick(world);
    if(life.view('lino')?.balloon?.kind==='dots'){dots++;
      if(!(cell.y===tree.y&&Math.abs(cell.x-tree.x)===1))talkedFromAboveOrBelow=true;}}
  assert.equal(cell.y,tree.y,'same row as the tree, never above or below it');
  assert.equal(Math.abs(cell.x-tree.x),1,'right beside the trunk');
  assert.equal(facing,cell.x<tree.x?'right':'left','in profile, facing the tree');
  assert.ok(dots>10,'dotted balloon while talking: '+dots);
  assert.ok(!talkedFromAboveOrBelow,'the balloon only shows beside the tree');
});

test('one small productive block a day, at a real place, then plain life',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const made:string[]=[];
  const life=new DailyLife({places:{pomar:{art:'macieira'}},routines:{lina:routine({periods:[{from:0,activities:[
    {label:'Colhendo fruta',at:['pomar'],stay:3,produce:{item:'maca',count:2,stockBelow:10},instead:'Passeando pelo pomar'}]}]})}});
  const cell={x:4,y:5};
  const world={hour:10,day:1,weather:'clear',map:{width:12,height:12},occupied:new Set<string>(),
    collision:{passable:()=>true,canStep:()=>true},actors:[{id:'lino',who:'lina',cell,speed:2,free:true,ordered:false}],
    spots:()=>[ {x:5,y:5}],bond:()=>'conhecido',stock:()=>0,produce:(_id:string,w:{item:string})=>{made.push(w.item);return true;},
    move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},face(){},sleeping(){},woke(){},cheer(){}} as never;
  for(let i=0;i<300;i++)life.tick(world);
  assert.deepEqual(made,['maca'],'produces once, not on every repeat of the block');
  assert.equal(life.view('lino')!.label,'Passeando pelo pomar');
});

test('day theme is one choice all day and never yesterday theme',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const labels=new Set<string>();let previous='';
  for(let day=1;day<=6;day++){
    const life=new DailyLife({places:{praia:{shore:true},fogueira:{objectType:'campfire'}},routines:{dora:routine({periods:[{from:0,activities:[
      {label:'Pescando',at:['praia'],stay:30,theme:'pesca',produce:{item:'peixe',count:1}},
      {label:'Cozinhando',at:['fogueira'],stay:30,theme:'panela',produce:{item:'prato',count:1}}]}]})}});
    const cell={x:2,y:2};
    const world={hour:8,day,weather:'clear',map:{width:12,height:12},occupied:new Set<string>(),
      collision:{passable:()=>true,canStep:()=>true},actors:[{id:'dora',who:'dora',cell,speed:2,free:true,ordered:false}],
      spots:()=>[ {x:3,y:2}],bond:()=>'conhecido',stock:()=>0,produce:()=>true,
      move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},face(){},sleeping(){},woke(){},cheer(){}} as never;
    life.tick(world);const label=life.view('dora')!.label;
    if(day>1)assert.notEqual(label,previous,'theme changes from yesterday');
    previous=label;labels.add(label);
  }
  assert.ok(labels.has('Pescando')&&labels.has('Cozinhando'),'both themes happen across days');
});

test('late for a block skips to the current period, meal and rest care once',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const cared:string[]=[];
  const life=new DailyLife({places:{banco:{objectType:'tag-banco'}},routines:{noah:routine({periods:[
    {from:5,activities:[{label:'Na horta',at:['banco'],stay:600}]},
    {from:12,activities:[{label:'Almoçando',at:['banco'],stay:30,meal:true}]}]})}});
  const cell={x:9,y:4};
  const world=(hour:number)=>({hour,day:1,weather:'clear',map:{width:12,height:12},occupied:new Set<string>(),
    collision:{passable:()=>true,canStep:()=>true},actors:[{id:'noah',who:'noah',cell,speed:2,free:true,ordered:false}],
    spots:()=>[ {x:10,y:4}],bond:()=>'conhecido',care:(_id:string,k:string)=>cared.push(k),
    move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},face(){},sleeping(){},woke(){},cheer(){}}) as never;
  for(let i=0;i<20;i++)life.tick(world(11));
  assert.equal(life.view('noah')!.label,'Na horta');
  for(let i=0;i<20;i++)life.tick(world(12));
  assert.equal(life.view('noah')!.label,'Almoçando','does not finish the missed block first');
  assert.deepEqual(cared,['meal']);
});

test('routine only draws places that exist, are reachable and fit the walk',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const world=(activities:unknown[],spots:Record<string,{x:number;y:number}[]>,hour=8,stock:Record<string,number>={},id='lino')=>{
    const cell={x:2,y:10};
    const life=new DailyLife({places:{rio:{shore:true},banco:{objectType:'tag-banco'},serraria:{building:'serraria'}},
      routines:{lina:routine({periods:[{from:6,activities:activities as never},{from:12,activities:[{label:'Almoço',at:['banco'],stay:5}]}]})}} as never);
    const w={hour,day:1,weather:'clear',map:{width:80,height:20},occupied:new Set<string>(),
      collision:{passable:()=>true,canStep:()=>true},actors:[{id,who:'lina',cell,speed:2,free:true,ordered:false}],
      spots:(name:string)=>spots[name]??[],bond:()=>'conhecido',stock:(item:string)=>stock[item]??0,produce:()=>true,
      move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},face(){},sleeping(){},woke(){},cheer(){}} as never;
    life.tick(w);return life.view(id)!.label;
  };
  // River far outside the routine radius never wins, however heavy its weight.
  assert.equal(world([{label:'No rio',at:['rio'],stay:30,weight:100},{label:'No banco',at:['banco'],stay:30}],
    {rio:[{x:70,y:10}],banco:[{x:5,y:10}]}),'No banco');
  // A building that is not finished yet has no spot: it is not drawn.
  assert.equal(world([{label:'Na serraria',at:['serraria'],stay:30,weight:100},{label:'No banco',at:['banco'],stay:30}],
    {serraria:[],banco:[{x:5,y:10}]}),'No banco');
  assert.equal(world([{label:'Na serraria',at:['serraria'],stay:30}],{serraria:[{x:6,y:10}]}),'Na serraria');
  // Nothing reachable: honest stroll near base, not the missing place's label.
  assert.equal(world([{label:'Na serraria',at:['serraria'],stay:30}],{serraria:[]}),'Passeando perto da base');
  // End of the period: no time to walk far and still do something there.
  assert.equal(world([{label:'No rio',at:['rio'],stay:30,weight:100},{label:'No banco',at:['banco'],stay:5}],
    {rio:[{x:30,y:10}],banco:[{x:4,y:10}]},11.85),'No banco');
  // Missing ingredient is checked before choosing, not on arrival.
  assert.equal(world([{label:'Fazendo corda',at:['serraria'],stay:30,weight:100,produce:{item:'corda',count:1,uses:{item:'fibra',count:2}},instead:'Folga'},
    {label:'No banco',at:['banco'],stay:30}],{serraria:[{x:6,y:10}],banco:[{x:5,y:10}]},8,{fibra:0}),'No banco');
  assert.equal(world([{label:'Fazendo corda',at:['serraria'],stay:30,produce:{item:'corda',count:1,uses:{item:'fibra',count:2}},instead:'Folga'}],
    {serraria:[{x:6,y:10}]},8,{fibra:2}),'Fazendo corda');
  // Equal weight: the place near the base wins most draws over the far one.
  let near=0;for(let i=0;i<40;i++)
    if(world([{label:'No rio',at:['rio'],stay:60},{label:'No banco',at:['banco'],stay:60}],
      {rio:[{x:40,y:10}],banco:[{x:4,y:10}]},8,{},'m'+i)==='No banco')near++;
  assert.ok(near>25,'near wins most: '+near+'/40');
});
test('a morning start does not send a late riser straight to bed',()=>{
  const g=make(8,{wake:9,sleep:1,periods:[{from:6,activities:[{label:'Passeando',at:[]}]}]});
  run(g,200);assert.ok(g.characters().every(c=>c.balloon?.kind!=='sleep'));assert.ok(!/Dormindo|Indo dormir/.test(g.characters()[0].label));
});

test('a nocturnal resident awake in the morning is never cold, and walking to bed is not cold yet',()=>{
  // Mira's shape: scheduled asleep 6h-14h, but up in the morning far from
  // home and from the only campfire. The scheduled hours alone are not cold.
  const morning=night([{type:'campfire',x:50,y:5}],undefined,9,
    {wake:14,sleep:6,periods:[{from:0,activities:[{label:'Passeando',at:[],stay:5}]}]});
  let cold=false,label='';
  run(morning,200,()=>{cold||=!!morning.sim.condition('a')!.cold;label=morning.characters()[0].label;});
  assert.ok(!cold,'awake in the daytime, however nocturnal the routine');
  assert.doesNotMatch(label,/com frio/);
  assert.ok(morning.characters()[0].balloon?.kind!=='sleep','really awake, not asleep');

  // At night the walk to the bench is not cold yet; lying on it outside is.
  const g=night([{type:'tag-banco',x:8,y:2}]);
  run(g,3);
  assert.match(g.characters()[0].label,/Indo dormir/);
  assert.ok(!g.sim.condition('a')!.cold,'still walking to bed');
  run(g,100);
  assert.ok(g.sim.condition('a')!.cold,'lying down outside, away from fire');
  assert.match(g.characters()[0].label,/com frio/);
});

test('the cold line is said once a night, asleep outside, and never repeats after reloading',()=>{
  const line='Brrr, que frio!';
  const g=night([{type:'tag-banco',x:8,y:2}],undefined,23,{mood:{says:{cold:line}}});
  const said=new Set<number>();let sleptThrough=true;
  run(g,300,()=>{const c=g.characters()[0];
    const b=c.balloon as {words?:string;seq:number;text?:string}|undefined;
    if(b?.words){said.add(b.seq);assert.equal(b.text,line);
      if(c.actionMotion!=='sleep')sleptThrough=false;}});
  assert.equal(said.size,1,'one cold balloon the whole night');
  assert.ok(sleptThrough,'a mumble: never woke them');
  assert.equal(g.characters()[0].balloon?.kind,'sleep','the sleep balloon is back after the line');
  assert.ok(g.sim.condition('a')!.cold,'still cold, so the snowflake is back too');
  const again=new Game(g.project,g.rules,g.save());
  let repeated=false;
  run(again,300,()=>{if((again.characters()[0].balloon as {words?:string}|undefined)?.words)repeated=true;});
  assert.ok(!repeated,'a reload the same night does not repeat it');
});
test('the cold line waits out an order and comes back the next night',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const life=new DailyLife({places:{fogueira:{objectType:'campfire'}},
    routines:{lina:routine({mood:{says:{cold:'Que frio!'}}})}});
  const cell={x:2,y:2};
  const world=(day:number,ordered:boolean)=>({hour:23,day,weather:'clear',map:{width:30,height:10},
    occupied:new Set<string>(),collision:{passable:()=>true,canStep:()=>true},
    actors:[{id:'a',who:'lina',cell,speed:1,free:!ordered,ordered}],
    spots:()=>[{x:25,y:5}],bond:()=>'conhecido',move:()=>true,face(){},sleeping(){},woke(){},cheer(){}}) as never;
  for(let i=0;i<30;i++)life.tick(world(1,true));
  assert.ok(!life.view('a')!.balloon?.words,'an order is never interrupted');
  let said=0,was='';
  for(let i=0;i<200;i++){life.tick(world(1,false));const b=life.view('a')!.balloon;
    if(b?.words&&was!==b.seq+':'+b.text){said++;was=b.seq+':'+b.text;}}
  assert.equal(said,1,'said once when free, still the same night');
  const restored=new DailyLife({places:{fogueira:{objectType:'campfire'}},
    routines:{lina:routine({mood:{says:{cold:'Que frio!'}}})}});
  restored.restore(life.save());
  let repeated=false;
  for(let i=0;i<200;i++){restored.tick(world(1,false));if(restored.view('a')!.balloon?.words)repeated=true;}
  assert.ok(!repeated,'the saved night is not said again');
  let nextNight=false;
  for(let i=0;i<200;i++){restored.tick(world(2,false));if(restored.view('a')!.balloon?.words)nextNight=true;}
  assert.ok(nextNight,'the next cold night says it again');
});
test('the full-moon line is said once a moonlit night, awake and free, and never repeats after reloading',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const line='A lua está enorme hoje.';
  const make=()=>new DailyLife({places:{fogueira:{objectType:'campfire'}},
    routines:{lina:routine({mood:{says:{moon:line}}})}});
  const cell={x:2,y:2},life=make();
  const world=(opts:{day?:number;moon?:boolean;hour?:number;ordered?:boolean}={})=>({hour:opts.hour??20,day:opts.day??4,weather:'clear',moon:opts.moon??false,
    map:{width:30,height:10},occupied:new Set<string>(),collision:{passable:()=>true,canStep:()=>true},
    actors:[{id:'a',who:'lina',cell,speed:1,free:!opts.ordered,ordered:!!opts.ordered}],
    spots:()=>[{x:25,y:5}],bond:()=>'conhecido',move:()=>true,face(){},sleeping(){},woke(){},cheer(){}}) as never;
  for(let i=0;i<40;i++)life.tick(world({hour:20}));
  assert.ok(!life.view('a')!.balloon?.words,'no moon, no moon line');
  let said=0,was='',right=true;
  for(let i=0;i<200;i++){life.tick(world({moon:true,hour:20}));const b=life.view('a')!.balloon;
    if(b?.words&&was!==b.seq+':'+b.text){said++;was=b.seq+':'+b.text;if(b.text!==line)right=false;}}
  assert.equal(said,1,'one moon balloon the whole night');
  assert.ok(right,'the line of the routine is the one said');
  const restored=make();restored.restore(life.save());
  let repeated=false;
  for(let i=0;i<200;i++){restored.tick(world({moon:true,hour:20}));if(restored.view('a')!.balloon?.words)repeated=true;}
  assert.ok(!repeated,'a reload the same night does not repeat it');
  let normalNight=false;
  for(let i=0;i<200;i++){restored.tick(world({moon:false,hour:20,day:5}));if(restored.view('a')!.balloon?.words)normalNight=true;}
  assert.ok(!normalNight,'an ordinary night has no moon line');
  let asleep=false;
  const sleeper=make();
  for(let i=0;i<600;i++)sleeper.tick(world({moon:false,hour:20+i*0.005,day:5}));
  for(let i=0;i<100;i++){sleeper.tick(world({moon:true,hour:23.1,day:5}));if(sleeper.view('a')!.balloon?.words)asleep=true;}
  assert.ok(!asleep,'asleep nobody says it: the moon line waits for an awake night');
});
test('the routine reaches 48 cells around the base, and a tent standing there serves as one',async()=>{
  const {DailyLife}=await import('../packages/core/daily.ts');
  const run=(base:{x:number;y:number}|undefined,spot:{x:number;y:number})=>{
    const cell={x:2,y:10};
    const life=new DailyLife({places:{banco:{objectType:'tag-banco'}},
      routines:{lina:routine({periods:[{from:6,activities:[{label:'No banco',at:['banco'],stay:30}]}]})}} as never);
    const w={hour:7,day:1,weather:'clear',map:{width:140,height:20},occupied:new Set<string>(),
      collision:{passable:()=>true,canStep:()=>true},
      actors:[{id:'a',who:'lina',cell,speed:2,free:true,ordered:false,...(base?{base}:{})}],
      spots:()=>[spot],bond:()=>'conhecido',move:()=>true,face(){},sleeping(){},woke(){},cheer(){}} as never;
    life.tick(w);return life.view('a')!.label;
  };
  // A barraca é a base: 48 células dela ainda são rotina, 49 já não são.
  const tent={x:10,y:10};
  assert.equal(run(tent,{x:58,y:10}),'No banco','48 células da barraca');
  assert.notEqual(run(tent,{x:59,y:10}),'No banco','49 células da barraca já ficam fora');
  // Sem base nenhuma, a conta é feita de onde ele está.
  assert.equal(run(undefined,{x:22,y:10}),'No banco');
});
