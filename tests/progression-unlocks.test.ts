import test from 'node:test';
import assert from 'node:assert/strict';
import {auditProgression,evaluateProgress,milestonesSchema,milestoneStateSchema,newMilestones,originLabel,safeOriginLabel,unlockAvailable} from '../packages/core/milestones.ts';
import {applyProgression} from '../packages/core/progression-profile.ts';

// Generic fixture: no game names or ids, only the reusable core contract.
const goal=(label:string,count=1)=>({kind:'tally' as const,of:'harvest',label,count});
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
    {id:'secret-one',name:'Secret',secret:true,milestoneHint:2,condition:{any:[goal('a'),
      {kind:'tally' as const,of:'dishes',label:'b',count:1},
      {kind:'tally' as const,of:'sales',label:'c',count:1}],choose:2},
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
  const result=evaluateProgress(rules,state,g=>({built:3,explored:1} as Record<string,number>)[g.label]??0,42);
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

test('progression: a granted reward key opens its unlock even without an origin',()=>{
  // Discovery rewards in real data name house/offer/building keys whose only
  // declared gate is a milestone; earning the discovery must deliver them.
  const withReward=milestonesSchema.parse({list:[{name:'Start'},{name:'Later'}],
    house:{rug:2},offers:{seed:3},buildings:{lamp:3},
    discoveries:[{id:'first-harvest',name:'First harvest',condition:{all:[goal('harvest',10)]},
      rewards:{house:['rug'],offers:['seed'],buildings:['lamp']}}]});
  const state={...newMilestones(),reached:1};
  assert.equal(unlockAvailable(withReward,state,'house','rug',2),false,'before earning, the milestone gate holds');
  evaluateProgress(withReward,state,measureFrom({harvest:10}),2);
  assert.equal(unlockAvailable(withReward,state,'house','rug',2),true,'earned reward opens the house item');
  assert.equal(unlockAvailable(withReward,state,'offer','seed',3),true,'earned reward opens the offer');
  assert.equal(unlockAvailable(withReward,state,'building','lamp',3),true,'earned reward opens the building');
  // A parked origin still wins over a granted key: prepared future content stays shut.
  const parked=milestonesSchema.parse({list:[{name:'Start'}],house:{'future-chair':99},
    origins:{'house:future-chair':{source:'merchant',available:false}}});
  assert.equal(unlockAvailable(parked,{...newMilestones(),unlocks:['house:future-chair']},'house','future-chair',99),false);
});

test('progression: safeOriginLabel masks an authored label naming a secret until earned',()=>{
  const secretRules=milestonesSchema.parse({list:[{name:'Start'}],
    origins:{'house:trophy':{source:'achievement',ref:'secret-one',label:'Conquista: Secret'}},
    achievements:[{id:'secret-one',name:'Secret',secret:true,condition:{all:[goal('a')]},
      rewards:{house:['trophy']}}]});
  const origin=secretRules.origins!['house:trophy'];
  const before={...newMilestones()};
  assert.equal(safeOriginLabel(secretRules,before,origin),'Ainda não descoberto.','authored label must not leak the secret name');
  const after={...newMilestones(),achievements:{'secret-one':5}};
  assert.equal(safeOriginLabel(secretRules,after,origin),'Conquista: Secret','once earned, the authored label shows');
  assert.equal(safeOriginLabel(rules,before,rules.origins!['house:chair']),'Descoberta','non-secret origins keep the generic label');
});

test('progression: auditProgression flags data traps and stays quiet on coherent data',()=>{
  assert.deepEqual(auditProgression(rules),[],'the shared fixture is coherent');
  assert.deepEqual(auditProgression(undefined),[]);
  const trapped=milestonesSchema.parse({list:[{name:'Start'}],
    origins:{
      'house:ghost':{source:'achievement',ref:'missing-one'},
      'house:wrong-list':{source:'achievement',ref:'hidden-grove'},
      'house:no-ref':{source:'discovery'},
      'house:parked':{source:'merchant',available:false},
    },
    achievements:[
      {id:'dup-a',name:'A',condition:{all:[goal('a')]},rewards:{house:['shared','parked']}},
      {id:'impossible',name:'B',condition:{any:[goal('a'),goal('b')],choose:3}},
      {id:'too-many-skies',name:'C',condition:{all:[{kind:'weather',label:'Céus',count:5}]}},
      {id:'too-many-seasons',name:'D',condition:{all:[{kind:'seasons',label:'Estações',count:5}]}},
      {id:'too-many-hearts',name:'E',condition:{all:[{kind:'hearts',label:'Corações',count:6,of:'max'}]}},
    ],
    discoveries:[
      {id:'hidden-grove',name:'Hidden grove',condition:{all:[goal('explored')]},
        rewards:{house:['shared']}},
    ],
    future:[{id:'square',name:'Square',milestone:5,kind:'place',state:'available'}],
  });
  const issues=auditProgression(trapped).join('\n');
  for(const fragment of ['house:ghost','inexistente','house:wrong-list','lista errada','house:no-ref','nunca abre',
    'house:shared','concedida por','house:parked','estacionada','choose 3','impossível',
    '5 céu','5 estações','6 corações','future square','sem ref'])
    assert.ok(issues.includes(fragment),`audit should mention ${fragment}:\n${issues}`);
});

test('progression: audit flags gates and goals that can never open or count',()=>{
  const trapped=milestonesSchema.parse({list:[
      {name:'Start',required:[{kind:'weather',label:'Céu',count:1,of:'snow'}]},
      {name:'Later',choose:3,optional:[goal('a'),goal('b')],
        required:[{kind:'tally',label:'Feitos',count:1,of:'quests'},
          {kind:'houses',label:'Casas',count:1,of:'7'},
          {kind:'skills',label:'Ofícios',count:1,of:'alto'},
          {kind:'hearts',label:'Corações',count:1,of:'total'}]}],
    buildings:{ghost:99},house:{chair:99},nature:{hives:9},
    origins:{'house:chair':{source:'achievement',ref:'first'},
      'offer:late':{source:'milestone',milestone:9},
      'offer:granted':{source:'milestone',milestone:9}},
    achievements:[{id:'first',name:'First',condition:{all:[goal('a')]},
      rewards:{unlocks:['offer:granted']}}]});
  const issues=auditProgression(trapped).join('\n');
  for(const fragment of ['céu snow','choose 3 de 2 objetivos optional','contador quests',
    'casas no nível 7','habilidades no nível alto','corações of:total',
    'portão building:ghost no marco 99','natureza hives no marco 9',
    'origem offer:late abre no marco 9'])
    assert.ok(issues.includes(fragment),`audit should mention ${fragment}:\n${issues}`);
  // Gate 99 WITH an origin is the authored parking pattern, and a reward-granted
  // key opens even a beyond-the-list milestone origin: neither is flagged.
  assert.ok(!issues.includes('house:chair'),'parked-by-origin gate stays quiet');
  assert.ok(!issues.includes('offer:granted'),'reward-granted origin stays quiet');
});

test('progression: applyProgression refuses a trapped profile and accepts a coherent one',()=>{
  const project={settings:{houses:{items:[{id:'chair',name:'Chair',w:1,h:1,place:'floor'}]}},
    economy:{items:[{id:'lamp'},{id:'early'},{id:'plank'},{id:'rope'}],
      buildings:[{id:'workshop'}],inventory:{slots:1,start:{}},
      shop:{offers:[{item:'lamp',price:1,count:1}]}},
    scene:{width:2,height:2,packProps:[]}} as never;
  const coherent={version:1,milestones:rules};
  assert.equal(applyProgression(project,coherent).settings?.milestones?.achievements?.length,2,
    'coherent profile still applies untouched');
  const trapped={version:1,milestones:{list:[{name:'Start'}],
    origins:{'house:ghost':{source:'achievement',ref:'missing-one'},
      'house:parked':{source:'merchant',available:false}},
    achievements:[
      {id:'dup-a',name:'A',condition:{all:[goal('a')]},rewards:{house:['shared','parked']}},
      {id:'impossible',name:'B',condition:{any:[goal('a')],choose:2}},
    ],
    discoveries:[{id:'dup-b',name:'C',condition:{all:[goal('b')]},rewards:{house:['shared']}}],
    future:[{id:'harbour',name:'Harbour',milestone:8,kind:'place',state:'available'}]}};
  assert.throws(()=>applyProgression(project,trapped),(error:Error)=>{
    for(const fragment of ['armadilha de dado','house:ghost','inexistente','house:shared','concedida por',
      'house:parked','estacionada','impossível','future harbour','sem ref'])
      assert.ok(error.message.includes(fragment),`refusal should name ${fragment}: ${error.message}`);
    return true;
  },'new authored data is born audited: every trap refuses at profile validation');
});

test('progression: applyProgression refuses dead cross-references into the project',()=>{
  const project={settings:{houses:{paints:{wall:[{id:'stars',name:'Stars'}],floor:[]}}},
    economy:{items:[{id:'lamp'}],buildings:[{id:'workshop'}],inventory:{slots:1,start:{}},
      shop:{offers:[{item:'lamp',price:1,count:1}]}},
    scene:{width:2,height:2,packProps:[]}} as never;
  const dead={version:1,milestones:{list:[{name:'Start',grants:{ghost:1},
      required:[{kind:'built',label:'Build',count:1,of:'castle'},
        {kind:'stock',label:'Keep',count:1,items:['lamp','gem']}]},{name:'Later'}],
    buildings:{tower:2},house:{'wall:stars':2,throne:2},
    origins:{'building:keep':{source:'merchant'},
      'building:future-hall':{source:'event',available:false}},
    achievements:[{id:'first',name:'First',condition:{all:[goal('a')]},
      rewards:{house:['wall:stars','throne'],buildings:['workshop','tower'],
        offers:['lamp','crown'],items:{lamp:1,gem:1},unlocks:['discovery:first','house:throne']}}]}};
  assert.throws(()=>applyProgression(project,dead),(error:Error)=>{
    for(const fragment of ['referência morta','entrega o item inexistente ghost',
      'construir castle','item inexistente gem','portão aponta para construção inexistente: building:tower',
      'portão aponta para peça de casa inexistente: house:throne',
      'origem aponta para construção inexistente: building:keep',
      'recompensa de achievement:first aponta para oferta de item inexistente: offer:crown'])
      assert.ok(error.message.includes(fragment),`refusal should name ${fragment}: ${error.message}`);
    // Prepared content and other systems' keys are not dead references.
    assert.ok(!error.message.includes('future-hall'),'parked origin target may not exist yet');
    assert.ok(!error.message.includes('wall:stars'),'authored paint is a real house key');
    assert.ok(!error.message.includes('discovery:first'),'discovery keys belong to their system');
    return true;
  },'a typo in a reward/origin/gate/goal refuses instead of silently never opening');
});

test('progression: audit flags dead data the measure silently ignores',()=>{
  const trapped=milestonesSchema.parse({list:[
      {name:'Start',grants:{plank:0},required:[{kind:'placed',label:'Pôr',count:1}]},
      {name:'Later',required:[{kind:'residents',label:'Gente',count:2,items:['plank'],of:'adultos'},
        {kind:'stock',label:'Guardar',count:3,items:['plank'],of:'madeira'}]}],
    when:{lamp:{hours:[8,8]},rope:{seasons:[]},seed:{seasons:[],rain:true}},
    origins:{workshop:{source:'merchant'}},
    achievements:[{id:'first',name:'First',condition:{all:[goal('a')]},
      rewards:{unlocks:['lamp'],items:{rope:0}}}]});
  const issues=auditProgression(trapped).join('\n');
  for(const fragment of ['placed sem items','residents com items','residents of:adultos',
    'stock com items e of:madeira','janela de venda de lamp','hours [8,8]','janela vazia',
    'janela de venda de rope com seasons vazio','origem workshop sem namespace',
    'concede a chave lamp sem namespace','entrega plank em quantidade 0',
    'entrega rope em quantidade 0'])
    assert.ok(issues.includes(fragment),`audit should mention ${fragment}:\n${issues}`);
  // Empty seasons WITH the rain shortcut still sells in the rain: not dead.
  assert.ok(!issues.includes('seed'),'rain window stays quiet');
});

test('progression: applyProgression refuses an undeclared sale season, accepts the declared one',()=>{
  const project={settings:{houses:{items:[]},
      calendar:{months:['M1','M2'],daysPerMonth:10,seasons:[{id:'calor',name:'Calor',from:1}]}},
    economy:{items:[{id:'lamp'}],buildings:[],inventory:{slots:1,start:{}},
      shop:{offers:[{item:'lamp',price:1,count:1}]}},
    scene:{width:2,height:2,packProps:[]}} as never;
  const profile=(when:unknown)=>({version:1,milestones:{list:[{name:'Start'}],when}});
  assert.ok(applyProgression(project,profile({lamp:{seasons:['calor']}})),
    'declared season applies untouched');
  assert.ok(applyProgression(project,profile({lamp:{seasons:['gelo'],rain:true}})),
    'rain shortcut still sells, so the undeclared season is not refused');
  assert.throws(()=>applyProgression(project,profile({lamp:{seasons:['gelo']}})),
    /referência morta: janela de venda de lamp nomeia a estação gelo/);
});

test('progression: audit flags a milestone list that cannot be walked as written',()=>{
  const trapped=milestonesSchema.parse({list:[
      {name:'Start',day:10},
      {name:'Soon middle',soon:true},
      {name:'Never reached',day:5,choose:0,optional:[goal('a'),goal('b')]}],
    when:{lamp:{}},
    origins:{'offer:lamp':{source:'merchant',ref:'first'}}});
  const issues=auditProgression(trapped).join('\n');
  for(const fragment of ['soon antes do fim','1 marco(s) seguintes nunca são alcançados',
    'abre no dia 5, antes do dia 10 de um marco anterior','choose 0 com 2 objetivos optional',
    'janela de venda de lamp vazia','origem offer:lamp (merchant) com ref first'])
    assert.ok(issues.includes(fragment),`audit should mention ${fragment}:\n${issues}`);
  // A `soon` LAST milestone and equal/increasing days are the authored shapes.
  const coherent=milestonesSchema.parse({list:[
    {name:'Start',day:2},{name:'Same day',day:2,choose:1,optional:[goal('a')]},
    {name:'Coming',soon:true,day:30}]});
  assert.deepEqual(auditProgression(coherent),[]);
});

test('progression: applyProgression refuses stock/animals goals naming nothing real',()=>{
  const project={settings:{houses:{items:[]}},
    economy:{items:[{id:'pedra',name:'Pedra',category:'material'},{id:'maca',name:'Maçã',category:'crop'}],
      buildings:[],inventory:{slots:1,start:{}},shop:{offers:[{item:'maca',price:1,count:1}]}},
    scene:{width:2,height:2,packProps:[]}} as never;
  const profile=(goal:unknown)=>({version:1,milestones:{list:[{name:'Start',required:[goal]}]}});
  // Category, the minerals collection group and a default farm species count.
  assert.ok(applyProgression(project,profile({kind:'stock',label:'Minerais',count:3,of:'minerals'})));
  assert.ok(applyProgression(project,profile({kind:'stock',label:'Colheitas',count:3,of:'crop'})));
  assert.ok(applyProgression(project,profile({kind:'animals',label:'Galinhas',count:2,of:'galinha'})));
  assert.throws(()=>applyProgression(project,profile({kind:'stock',label:'Madeiras',count:3,of:'madeira'})),
    /referência morta: marco 1 \(Start\) conta o estoque da categoria\/grupo madeira/);
  assert.throws(()=>applyProgression(project,profile({kind:'animals',label:'Dragões',count:1,of:'dragao'})),
    /referência morta: marco 1 \(Start\) conta animais da espécie dragao/);
});

test('progression: audit flags double-counted choices and sale fields that restrict nothing',()=>{
  const trapped=milestonesSchema.parse({list:[
      {name:'Start',choose:2,optional:[goal('colher',5),goal('colher mais',10),
        {kind:'stock',label:'Guardar',count:3,items:['plank','plank']}]},
      {name:'Later'}],
    when:{lamp:{hours:[0,24]},rope:{fromDay:1},seed:{rain:false},
      bait:{rain:true,night:true},fruit:{seasons:['verao','verao']}},
    achievements:[{id:'first',name:'First',
      condition:{any:[goal('a'),goal('a de novo')],choose:2}}]});
  const issues=auditProgression(trapped).join('\n');
  for(const fragment of ['marco 1 (Start) repete a mesma medida (tally of:harvest) na lista optional',
    'achievement:first repete a mesma medida (tally of:harvest) na lista any',
    'repete o item plank em items','janela de venda de lamp com hours [0,24]',
    'janela de venda de rope com fromDay 1','janela de venda de seed com rain:false',
    'janela de venda de bait com rain e night sem seasons',
    'janela de venda de fruit repete a estação verao'])
    assert.ok(issues.includes(fragment),`audit should mention ${fragment}:\n${issues}`);
  // Distinct measures in a choice list and windows that really restrict —
  // rain beside seasons and night, an overnight hour range, a later fromDay —
  // are the authored shapes and stay quiet.
  const coherent=milestonesSchema.parse({list:[
      {name:'Start',choose:2,optional:[goal('colher',5),
        {kind:'tally',of:'sales',label:'vender',count:5},
        {kind:'stock',label:'Guardar',count:3,items:['plank','rope']}]}],
    when:{seed:{seasons:['primavera'],rain:true,night:false,fromDay:5},
      bait:{hours:[20,6]},lamp:{hours:[8,18]}},
    achievements:[{id:'first',name:'First',condition:{any:[goal('a'),
      {kind:'tally',of:'dishes',label:'b',count:1}],choose:2}}]});
  assert.deepEqual(auditProgression(coherent),[]);
});
