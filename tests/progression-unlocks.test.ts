import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateProgress,milestonesSchema,milestoneStateSchema,newMilestones,originLabel,unlockAvailable} from '../packages/core/milestones.ts';

// Generic fixture: no game names or ids, only the reusable core contract.
const goal=(label:string,count=1)=>({kind:'tally' as const,of:label,label,count});
const rules=milestonesSchema.parse({
  list:[{name:'Start'},{name:'Later'}],
  buildings:{workshop:99},offers:{lamp:2},house:{chair:99},
  origins:{
    'building:workshop':{source:'achievement',ref:'first-build'},
    'house:chair':{source:'discovery',ref:'hidden-grove'},
    'offer:lamp':{source:'merchant'},
    'building:parked':{source:'event',available:false},
    'offer:early':{source:'milestone',milestone:2},
  },
  achievements:[
    {id:'first-build',name:'First build',condition:{all:[goal('built')]},
      rewards:{buildings:['workshop'],items:{plank:2}}},
    {id:'secret-one',name:'Secret',secret:true,milestoneHint:2,condition:{any:[goal('a'),goal('b'),goal('c')],choose:2},
      rewards:{unlocks:['offer:lamp'],items:{plank:1,rope:1}}},
  ],
  discoveries:[
    {id:'hidden-grove',name:'Hidden grove',condition:{all:[goal('explored')]},
      rewards:{house:['chair','chair']}},
  ],
  future:[
    {id:'square',name:'Square',milestone:5,kind:'place',state:'planned'},
    {id:'harbour',name:'Harbour',milestone:8,kind:'place',state:'prepared',ref:'harbour-map'},
    {id:'next-island',name:'Next island',milestone:12,kind:'island',state:'planned'},
  ],
});
const measureFrom=(counts:Record<string,number>)=>(g:{label:string})=>counts[g.label]??0;

test('progression: old save and old rules still parse untouched',()=>{
  const old=milestoneStateSchema.parse({reached:3,tally:{built:1},dishes:[]});
  assert.equal(old.achievements,undefined);
  assert.equal(milestonesSchema.parse({list:[{name:'Only'}]}).origins,undefined);
  // Without an origin the plain milestone gate decides, as before.
  const state={...newMilestones(),reached:3};
  assert.equal(unlockAvailable(rules,state,'offer','plain',2),true);
  assert.equal(unlockAvailable(rules,state,'offer','plain',9),false);
  assert.equal(unlockAvailable(undefined,state,'offer','plain',9),true);
});

test('progression: achievement origin blocks past the milestone gate, evaluate frees it',()=>{
  const state={...newMilestones(),reached:99};
  assert.equal(unlockAvailable(rules,state,'building','workshop',99),false,'milestone 99 is no longer the real lock');
  const result=evaluateProgress(rules,state,measureFrom({built:1}),7);
  assert.deepEqual(result.achievements.map(a=>a.id),['first-build']);
  assert.equal(state.achievements?.['first-build'],7,'earned day stamped');
  assert.deepEqual(state.unlocks,['building:workshop']);
  assert.deepEqual(result.items,{plank:2});
  assert.equal(unlockAvailable(rules,state,'building','workshop',99),true);
});

test('progression: discovery origin and merchant origin need the granted key',()=>{
  const state={...newMilestones(),reached:99};
  assert.equal(unlockAvailable(rules,state,'house','chair',99),false);
  assert.equal(unlockAvailable(rules,state,'offer','lamp',2),false,'merchant origin ignores the milestone gate');
  evaluateProgress(rules,state,measureFrom({explored:1}),3);
  assert.equal(unlockAvailable(rules,state,'house','chair',99),true);
  state.unlocks?.push('offer:lamp');
  assert.equal(unlockAvailable(rules,state,'offer','lamp',2),true);
});

test('progression: available:false parks an unlock; everything-open frees it for testing',()=>{
  const state={...newMilestones(),reached:99,unlocks:['building:parked']};
  assert.equal(unlockAvailable(rules,state,'building','parked'),false,'even a granted key does not open a parked unlock');
  assert.equal(unlockAvailable(rules,{...state,open:true},'building','parked'),true);
  assert.equal(unlockAvailable({...rules,open:true},state,'building','workshop',99),true);
});

test('progression: milestone origin uses its own milestone over the plain gate',()=>{
  assert.equal(unlockAvailable(rules,{...newMilestones(),reached:1},'offer','early',99),false);
  assert.equal(unlockAvailable(rules,{...newMilestones(),reached:2},'offer','early',99),true);
});

test('progression: future registry unlocks nothing and stays out of the state',()=>{
  const state={...newMilestones(),reached:99};
  const result=evaluateProgress(rules,state,measureFrom({}),30);
  assert.deepEqual(result,{achievements:[],discoveries:[],items:{}});
  assert.equal(state.unlocks,undefined);
  assert.equal(unlockAvailable(rules,state,'building','square'),true,'no origin: plain gate, future entry is not a lock');
  const parked=milestonesSchema.parse({list:[{name:'A'}],
    origins:{'building:square':{source:'event',available:false}},
    future:[{id:'square',name:'Square',milestone:1,kind:'place',state:'available'}]});
  assert.equal(unlockAvailable(parked,state,'building','square'),false,'future state:available alone grants nothing');
});

test('progression: rewards never duplicate, re-evaluating earns nothing twice',()=>{
  const state={...newMilestones(),reached:1};
  const first=evaluateProgress(rules,state,measureFrom({built:5,explored:5}),4);
  assert.deepEqual(first.items,{plank:2});
  assert.deepEqual(state.unlocks,['building:workshop','house:chair'],'chair granted once despite being listed twice');
  const again=evaluateProgress(rules,state,measureFrom({built:5,explored:5}),5);
  assert.deepEqual(again,{achievements:[],discoveries:[],items:{}});
  assert.deepEqual(state.unlocks,['building:workshop','house:chair']);
  assert.equal(state.achievements?.['first-build'],4,'original day kept');
});

test('progression: any/choose needs k of m, all still gates',()=>{
  const one={...newMilestones()};
  assert.deepEqual(evaluateProgress(rules,one,measureFrom({a:1}),1).achievements,[],'1 of 3 is not choose:2');
  const two={...newMilestones()};
  const result=evaluateProgress(rules,two,measureFrom({a:1,c:1}),1);
  assert.deepEqual(result.achievements.map(a=>a.id),['secret-one']);
  assert.deepEqual(result.items,{plank:1,rope:1});
  assert.equal(unlockAvailable(rules,two,'offer','lamp',2),true,'raw unlocks reward granted the merchant offer');
  const both=milestonesSchema.parse({list:[{name:'A'}],achievements:[
    {id:'both',name:'Both',condition:{all:[goal('x')],any:[goal('y'),goal('z')]}}]});
  const s={...newMilestones()};
  assert.deepEqual(evaluateProgress(both,s,measureFrom({y:1}),1).achievements,[],'all missing');
  assert.deepEqual(evaluateProgress(both,s,measureFrom({x:1}),1).achievements,[],'any missing');
  assert.equal(evaluateProgress(both,s,measureFrom({x:1,z:1}),1).achievements.length,1);
});

test('progression: retroactive — an old save earns what it already did',()=>{
  const state=milestoneStateSchema.parse({reached:10,tally:{built:3,explored:1},dishes:[]});
  const result=evaluateProgress(rules,state,g=>state.tally[g.of??g.label]??0,42);
  assert.deepEqual(result.achievements.map(a=>a.id),['first-build']);
  assert.deepEqual(result.discoveries.map(d=>d.id),['hidden-grove']);
  assert.equal(state.discoveries?.['hidden-grove'],42);
});

test('progression: validation — unique ids per list, condition needs all or any',()=>{
  const dup=(extra:object)=>milestonesSchema.safeParse({list:[{name:'A'}],...extra}).success;
  const entry={id:'x',name:'X',condition:{all:[goal('a')]}};
  assert.equal(dup({achievements:[entry,entry]}),false);
  assert.equal(dup({discoveries:[entry,entry]}),false);
  assert.equal(dup({future:[{id:'x',name:'X',milestone:1,kind:'place',state:'planned'},
    {id:'x',name:'Y',milestone:2,kind:'island',state:'planned'}]}),false);
  assert.equal(dup({achievements:[{id:'x',name:'X',condition:{}}]}),false);
  assert.equal(dup({achievements:[{id:'x',name:'X',condition:{all:[]}}]}),false);
  assert.equal(dup({achievements:[entry],discoveries:[entry]}),true,'same id may live in both lists');
});

test('progression: originLabel never leaks a secret, authored label wins',()=>{
  assert.equal(originLabel({source:'achievement',ref:'secret-one'}),'Conquista');
  assert.equal(originLabel({source:'discovery',ref:'hidden-grove'}),'Descoberta');
  assert.equal(originLabel({source:'milestone',milestone:4}),'Marco 4');
  assert.equal(originLabel({source:'merchant'}),'Mercador');
  assert.equal(originLabel({source:'shop',label:'Loja da vila'}),'Loja da vila');
  assert.equal(originLabel(undefined),'Coleta, fabricação ou exploração');
});
