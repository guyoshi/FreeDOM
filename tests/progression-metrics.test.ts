import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {ProgressionMetrics,progressionBalanceReport,progressionMetricsSchema} from '../packages/core/progression-metrics.ts';
import {newGame} from './fixtures/island-game.ts';

const stamp=(day:number,activeMs:number,hour=8)=>({day,hour,activeMs});

test('metrics: calendar-only waiting is told apart from goal waiting',()=>{
  const m=new ProgressionMetrics();
  m.begin(stamp(1,0),['ana']);
  m.milestoneReached(1,0,stamp(1,0));
  // Goals done on day 2, but the milestone only opens on day 5.
  m.milestoneGoalsDone(2,5,stamp(2,600_000));
  const waiting=m.summary(stamp(3,900_000));
  assert.equal(waiting.milestones[1].waitingOnCalendar,true);
  assert.equal(waiting.milestones[1].calendarWaitSoFarMs,300_000);
  assert.equal(waiting.milestones[1].goalsDoneBeforeMinDay,true);
  m.milestoneReached(2,5,stamp(5,1_800_000));
  // Goals done after the minimum day: no calendar wait at all.
  m.milestoneGoalsDone(3,6,stamp(9,2_400_000));
  m.milestoneReached(3,6,stamp(9,2_400_000));
  const s=m.summary(stamp(10,3_000_000),{'2':'Segundo'});
  assert.equal(s.milestones[1].name,'Segundo');
  assert.equal(s.milestones[1].calendarWaitMs,1_200_000);
  assert.equal(s.milestones[1].calendarWaitDays,2.67);
  assert.equal(s.milestones[1].activeMsToReach,1_800_000);
  assert.equal(s.milestones[1].sincePreviousMs,1_800_000);
  assert.equal(s.milestones[2].calendarWaitMs,undefined);
  assert.equal(s.milestones[2].goalsDoneBeforeMinDay,false);
  // First stamp wins: re-observing never rewrites history.
  m.milestoneGoalsDone(2,5,stamp(4,999));
  assert.equal(m.summary(stamp(10,3_000_000)).milestones[1].goalsDoneDay,2);
});

test('metrics: gaps between relevant objectives, drought and collection apart',()=>{
  const m=new ProgressionMetrics();
  m.begin(stamp(1,0),['ana']);
  m.earned('achievements','primeira',stamp(1,300_000));
  m.earned('discoveries','segredo',stamp(2,900_000));
  assert.equal(m.earned('discoveries','segredo',stamp(2,950_000)),false,'first time only');
  m.unlockGranted('building:oficina',stamp(2,900_000));
  m.residentArrived('noah',stamp(3,1_200_000));
  m.residentArrived('noah',stamp(4,1_500_000));
  m.residentJoined('noah',stamp(4,1_800_000));
  for(let i=0;i<50;i++)m.collectionFound('item:'+i,stamp(4,1_800_000+i*1000));
  m.xpGained('pescar',3,stamp(1,100_000));
  m.xpGained('pescar',1,stamp(2,200_000));
  m.xpGained('cozinhar',0,stamp(2,200_000));
  const s=m.summary(stamp(6,3_600_000));
  assert.equal(s.relevant.count,4,'achievement, discovery, unlock, resident joined');
  assert.equal(s.relevant.longestGapMs,900_000,'resident join after the unlock, or discovery after achievement');
  assert.equal(s.relevant.sinceLastMs,1_800_000,'time without a new relevant objective');
  assert.equal(s.relevant.last?.kind,'resident');
  assert.equal(s.collection.count,50);
  assert.equal(s.collection.longestGapMs,1000);
  assert.ok(!JSON.stringify(s.collection).includes('item:49'),'collection is aggregate only, no dump');
  const noah=s.residents.find(r=>r.id==='noah')!;
  assert.equal(noah.arrivals,2);
  assert.equal(noah.activeMsArrivalToJoin,600_000);
  assert.equal(s.residents.find(r=>r.id==='ana')?.initial,true);
  assert.deepEqual(s.xpByActivity.pescar,{xp:4,count:2,firstDay:1,lastDay:2});
  assert.equal(s.xpByActivity.cozinhar,undefined,'zero xp is not an activity');
});

test('metrics: schema roundtrip, broken field never blocks a load',()=>{
  const m=new ProgressionMetrics();
  m.begin(stamp(1,0));
  m.advanceTick(300);m.advanceTick(300);
  const saved=m.toSave();
  assert.equal(progressionMetricsSchema.parse(saved).activeMs,600);
  const again=new ProgressionMetrics(saved);
  assert.equal(again.activeMs,600);
  assert.equal(again.summary(stamp(1,600)).partial,false);
  const broken=new ProgressionMetrics({activeMs:'muito',milestones:{x:{}}});
  assert.equal(broken.activeMs,0);
  assert.equal(broken.summary(stamp(1,0)).partial,true,'broken instrumentation restarts partial');
  assert.equal(progressionMetricsSchema.safeParse({activeMs:-1}).success,false);
  assert.equal(progressionMetricsSchema.safeParse({activeMs:0,extra:1}).success,false);
});

const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const project=()=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const,
    progress:{levels:[10],full:5,actions:{pescar:{first:3,each:1}}},
    milestones:{list:[{name:'Começo'},
        {name:'Segundo',day:3,required:[{kind:'stock',items:['madeira'],label:'Madeira',count:2}]},
        {name:'Terceiro',required:[{kind:'stock',items:['pedra'],label:'Pedra',count:1}]}],
      achievements:[{id:'lenhador',name:'Lenhador',condition:{all:[{kind:'stock',items:['madeira'],label:'Madeira',count:2}]},
        rewards:{unlocks:['building:oficina']}}],
      discoveries:[{id:'pedra-vista',name:'Pedra vista',condition:{all:[{kind:'stock',items:['pedra'],label:'Pedra',count:1}]}}],
      origins:{'building:oficina':{source:'achievement',ref:'lenhador'}}}},
  economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:100}],
    items:[{id:'madeira',name:'Madeira',icon:'🪵',category:'material' as const},
      {id:'pedra',name:'Pedra',icon:'🪨',category:'material' as const}],
    inventory:{slots:10,start:{madeira:2}},warehouse:{slots:10},
    shop:{title:'Loja',currency:'coins',offers:[{item:'pedra',name:'Pedra',price:5,count:1}]}},
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],
    entities:[{id:'ana',name:'Ana',x:1,y:1}]}});

test('metrics in game: goals before min day, achievement, unlock, collection, xp, save roundtrip',()=>{
  const g=new Game(project() as never,rules);
  for(let i=0;i<25;i++)g.tick();
  let s=g.progressionMetrics();
  assert.equal(s.partial,false);
  assert.equal(s.activeMs,25*300);
  assert.equal(s.sessionActiveMs,25*300);
  assert.equal(s.milestones[0].reachedDay,1,'starting milestone stamped');
  assert.equal(s.milestones[1].goalsDoneDay,1,'goals already met on day 1');
  assert.equal(s.milestones[1].waitingOnCalendar,true,'but day 3 has not come');
  assert.equal(s.milestones[1].reachedDay,undefined);
  assert.equal(s.achievements.count,1);
  assert.equal(s.unlocks.items[0].id,'building:oficina');
  assert.equal(s.collection.count,0,'starting stock seeded in the constructor is not a discovery');
  const kinds=g.runLog().entries().map(e=>e.kind);
  assert.ok(kinds.includes('achievement.lenhador'));
  assert.ok(kinds.includes('unlock.building:oficina'));
  // Buying a new item is a collection first find, detected on the next tick.
  g.store!.money.coins=100;
  g.buyItem('coins',{item:'pedra',name:'Pedra',price:5,count:1} as never,'inventory');
  // achieve() re-checks at most every 20 idle ticks, so detection can lag that much.
  for(let i=0;i<25;i++)g.tick();
  s=g.progressionMetrics();
  assert.equal(s.collection.count,1);
  assert.equal(s.discoveries.count,1,'discovery earned once the stone is in stock');
  assert.ok(g.runLog().entries().some(e=>e.kind==='collection.item:pedra'));
  // Experience per activity reuses the existing credit counter.
  const credit=(g as unknown as {credit:(k:string,w?:string)=>number}).credit.bind(g);
  credit('pescar','sardinha');credit('pescar','sardinha');
  s=g.progressionMetrics();
  assert.deepEqual(s.xpByActivity.pescar,{xp:4,count:2,firstDay:1,lastDay:1});
  assert.equal(s.experience?.xp,4);
  // Save/load on day 3: active time and goalsDone survive, calendar wait is measured.
  const save=JSON.parse(JSON.stringify(g.save()));
  assert.ok(save.metrics,'optional metrics field is saved');
  save.world.day=3;
  const loaded=new Game(project() as never,rules,save);
  for(let i=0;i<25;i++)loaded.tick();
  const after=loaded.progressionMetrics();
  assert.equal(after.partial,false);
  assert.equal(after.sessionActiveMs,25*300);
  assert.ok(after.activeMs>25*300,'cumulative across sessions');
  assert.equal(after.milestones[1].reachedDay,3);
  assert.equal(after.milestones[1].goalsDoneDay,1,'not re-stamped after load');
  assert.ok((after.milestones[1].calendarWaitMs??0)>0);
  assert.ok((after.milestones[1].calendarWaitDays??0)>1.5&&(after.milestones[1].calendarWaitDays??0)<2,
    'goals done on day 1 morning, minimum day 3');
  assert.ok(loaded.runLog().entries().some(e=>e.kind==='milestone.2'&&
    (e.data?.calendarWaitMs as number)>0),'run log carries the milestone and its calendar wait');
  assert.equal(after.achievements.count,1,'nothing re-earned after load');
});

test('metrics in game: old save without the field loads partial, broken field too',()=>{
  const fresh=new Game(project() as never,rules);
  const save=JSON.parse(JSON.stringify(fresh.save()));
  delete save.metrics;
  const old=new Game(project() as never,rules,save);
  assert.equal(old.progressionMetrics().partial,true,'unknown past is said, not invented');
  save.metrics={activeMs:'quebrado'};
  const broken=new Game(project() as never,rules,JSON.parse(JSON.stringify(save)));
  assert.equal(broken.progressionMetrics().partial,true);
  for(let i=0;i<3;i++)broken.tick();
  assert.equal(broken.progressionMetrics().activeMs,900,'instrumentation keeps working after restart');
});

test('metrics in game: visitor arrival and joining are stamped',()=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[
    {id:'player',name:'Jogador',x:2,y:2},
    {id:'lina',name:'Tavares',model:'lina',x:4,y:4},
    {id:'noah',name:'Conélio',model:'noah',x:5,y:4}];
  w.project.characters=[{id:'lina',name:'Tavares',speed:5,scale:1},
    {id:'noah',name:'Conélio',speed:5,scale:1}] as never;
  w.project.settings={...w.project.settings,control:'none',start:{residents:1},
    visitors:{first:1,hour:9,stayDays:3,leaveHour:3,again:3,
      tent:'abrigos:tenda',fire:'utilidades:fogueira',
      boats:{up:'barcos:b',down:'barcos:b',left:'barcos:b',right:'barcos:b'},
      wishes:[{item:'maca',count:1}],
      spots:[{id:'praia',from:{x:18,y:12},shore:{x:18,y:10},land:{x:18,y:9},camp:{x:16,y:8}}]}} as typeof w.project.settings;
  w.project.routine={startHour:8,dayLengthMs:24*60_000};
  const g=new Game(w.project,w.rules,undefined,()=>0);
  for(let i=0;i<Math.round(1.2*60_000/300);i++)g.tick();
  const visitor=g.visitor;
  assert.ok(visitor,'the boat arrived');
  let s=g.progressionMetrics();
  const arrived=s.residents.find(r=>r.id===visitor.id)!;
  assert.equal(arrived.arrivedDay,1);
  assert.equal(arrived.joinedDay,undefined);
  g.store={money:{},inventory:{maca:2},warehouse:{}} as never;
  g.welcomeVisitor('maca');
  s=g.progressionMetrics();
  const joined=s.residents.find(r=>r.id===visitor.id)!;
  assert.equal(joined.joinedDay,1);
  assert.ok(joined.activeMsArrivalToJoin!==undefined);
  const kinds=g.runLog().entries().map(e=>e.kind);
  assert.ok(kinds.includes('resident.arrived')&&kinds.includes('resident.joined'));
});

test('metrics: the player page exposes the compact query, under the documented names',()=>{
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.ok(view.includes('freedomProgressionMetrics:'),'freedomProgressionMetrics is missing on window');
  assert.ok(view.includes("register('progressionMetrics'"),'inspect section progressionMetrics is missing');
});

test('balance report: calendar wait, drought, xp concentration and stalls are flagged with thresholds',()=>{
  const m=new ProgressionMetrics();
  m.begin(stamp(1,0),['ana']);
  m.milestoneReached(1,0,stamp(1,0));
  // Goals done at 10 min, milestone opens at 50 min: the segment is calendar-dominated.
  m.milestoneGoalsDone(2,5,stamp(2,600_000));
  m.milestoneReached(2,5,stamp(5,3_000_000));
  m.earned('achievements','primeira',stamp(5,3_000_000));
  m.collectionFound('item:pedra',stamp(5,3_000_000));
  m.residentArrived('noah',stamp(5,3_000_000));
  m.xpGained('pescar',90,stamp(5,3_000_000));
  m.xpGained('cozinhar',10,stamp(5,3_000_000));
  // Now at 110 min: 60 min without a relevant objective, collection or the resident staying.
  const report=progressionBalanceReport(m.summary(stamp(6,6_600_000)));
  const kinds=report.flags.map(f=>f.kind);
  assert.ok(kinds.includes('calendar-dominated'),'calendar wait share is named');
  assert.ok(kinds.includes('drought-now'),'current drought is named');
  assert.ok(kinds.includes('collection-stall'));
  assert.ok(kinds.includes('resident-waiting'));
  assert.ok(kinds.includes('xp-concentration'));
  assert.ok(!kinds.includes('short-sample'),'110 active minutes is not a short sample');
  assert.equal(report.thresholds.droughtMinutes,30,'thresholds are echoed for reproducibility');
  const calendar=report.flags.find(f=>f.kind==='calendar-dominated')!;
  assert.equal(calendar.milestone,2);
  assert.ok((calendar.share as number)>=0.5);
  // Raising the drought threshold above the stretch silences the drought, nothing else moves.
  const calm=progressionBalanceReport(m.summary(stamp(6,6_600_000)),{droughtMinutes:90});
  assert.ok(!calm.flags.some(f=>f.kind==='drought-now'));
  assert.ok(calm.flags.some(f=>f.kind==='calendar-dominated'));
});

test('balance report: short and partial samples say so instead of concluding',()=>{
  const fresh=new ProgressionMetrics();
  fresh.begin(stamp(1,0));
  const short=progressionBalanceReport(fresh.summary(stamp(1,300_000)));
  assert.ok(short.flags.some(f=>f.kind==='short-sample'));
  assert.ok(!short.flags.some(f=>f.level==='attention'),'nothing alarming in 5 quiet minutes');
  const old=new ProgressionMetrics({activeMs:'quebrado'});
  const partial=progressionBalanceReport(old.summary(stamp(1,0)));
  assert.equal(partial.partial,true);
  assert.ok(partial.flags.some(f=>f.kind==='partial-history'));
  // Waiting on the calendar right now is attention, with the wait so far.
  const m=new ProgressionMetrics();
  m.begin(stamp(1,0));
  m.milestoneReached(1,0,stamp(1,0));
  m.milestoneGoalsDone(2,5,stamp(2,600_000));
  const waiting=progressionBalanceReport(m.summary(stamp(3,1_800_000)));
  const flag=waiting.flags.find(f=>f.kind==='waiting-on-calendar')!;
  assert.ok(flag,'goals done, day missing');
  assert.equal(flag.waitMinutes,20);
  // The game query carries the reading, so freedomProgressionMetrics() shows it too.
  const g=new Game(project() as never,rules);
  const balance=g.progressionMetrics().balance;
  assert.ok(Array.isArray(balance.flags)&&balance.thresholds.droughtMinutes===30);
});
