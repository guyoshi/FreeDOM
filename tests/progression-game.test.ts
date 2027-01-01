import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';

/** Game-side integration of achievements/discoveries/origins (core: milestones.ts).
 *  Fixture mirrors tests/jornada.test.ts: a minimal project cast as never. */
const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const project=()=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const,
    milestones:{list:[{name:'Começo'},{name:'Segundo'}],
      buildings:{torre:2,ponte:2},offers:{pedra:99},house:{sofa:99},
      origins:{'building:torre':{source:'achievement',ref:'segredo'},
        'building:ponte':{source:'milestone',milestone:2},
        'offer:pedra':{source:'achievement',ref:'segredo'},
        'house:sofa':{source:'discovery',ref:'rio'}},
      achievements:[{id:'vista',name:'Vista bonita',icon:'🏆',condition:{all:[{kind:'residents',label:'Moradores',count:1}]}},
        {id:'segredo',name:'Segredo absoluto',icon:'🦄',secret:true,condition:{all:[{kind:'species',label:'Espécies',count:9}]}}],
      discoveries:[{id:'rio',name:'Rio novo',icon:'🔭',condition:{all:[{kind:'residents',label:'Moradores',count:1}]}}]}},
  economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[{id:'madeira',name:'Madeira',icon:'🪵',category:'material' as const},
      {id:'pedra',name:'Pedra',icon:'🪨',category:'material' as const}],
    buildings:[{id:'torre',name:'Torre',icon:'🗼',category:'estruturas',w:1,h:1,cost:[],hours:1,builders:1,pack:'ilha',prop:'torre'},{id:'ponte',name:'Ponte',icon:'🌉',category:'estruturas',w:1,h:1,cost:[],hours:1,builders:1,pack:'ilha',prop:'ponte'}],
    inventory:{slots:10,start:{madeira:1}},warehouse:{slots:10},
    shop:{title:'Loja',currency:'coins',offers:[{item:'pedra',name:'Pedra',price:5,count:1}]}},
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:1,y:1}]}});

test('Progressão no jogo: unlock de outro origem não lista no marco, o do marco lista',()=>{
  const g=new Game(project() as never,rules);
  const unlocks=g.milestoneView()!.list[1].unlocks,json=JSON.stringify(unlocks);
  assert.ok(json.includes('Ponte'),json);
  assert.ok(!json.includes('Torre'),json);
});

test('Progressão no jogo: mensagem honesta, nunca "marco 99" nem nome secreto',()=>{
  const g=new Game(project() as never,rules);
  const problem=g.buildProblem('torre',{x:0,y:0});
  assert.ok(!problem.includes('99')&&!problem.includes('Segredo'),problem);
  assert.throws(()=>g.buyForHouse('sofa'),e=>!/99/.test((e as Error).message));
  const pedra=g.collectionBook().find(e=>e.key==='item:pedra');
  assert.ok(pedra?.source&&!pedra.source.includes('Segredo')&&!pedra.source.includes('99'),pedra?.source);
});

test('Progressão no jogo: timeline traz conquista/descoberta obtidas, secreta não obtida nunca',()=>{
  const p=project(),fresh=new Game(p as never,rules);
  const save=JSON.parse(JSON.stringify(fresh.save()));
  save.milestones={reached:1,tally:{},dishes:[],achievements:{vista:2},discoveries:{rio:3},newsAchievement:'vista'};
  const g=new Game(p as never,rules,save),timeline=g.journeyView().timeline,json=JSON.stringify(timeline);
  const vista=timeline.find(e=>e.key==='achievement:vista');
  assert.equal(vista?.tab,'achievements');assert.equal(vista?.day,2);assert.equal(vista?.isNew,true);
  assert.equal(timeline.find(e=>e.key==='discovery:rio')?.tab,'discoveries');
  assert.ok(!json.includes('Segredo absoluto'),json);
});

test('Progressão no jogo: origem destrava de verdade (chave sem prefixo duplicado)',()=>{
  const p=project(),fresh=new Game(p as never,rules);
  // Locked before earning: achievement building, discovery house item, achievement offer.
  assert.equal(fresh.unlockedBuilding('torre'),false);
  assert.equal(fresh.shopNow(p.economy.shop).offers.length,0);
  assert.throws(()=>fresh.buyForHouse('sofa'));
  const save=JSON.parse(JSON.stringify(fresh.save()));
  save.milestones={reached:1,tally:{},dishes:[],achievements:{segredo:2},discoveries:{rio:2}};
  const g=new Game(p as never,rules,save);
  assert.equal(g.unlockedBuilding('torre'),true,'achievement origin unlocks the building');
  assert.deepEqual(g.shopNow(p.economy.shop).offers.map(o=>o.item),['pedra'],'achievement origin unlocks the offer');
  // Discovery earned: the house lock no longer blocks (failure, if any, is not the lock).
  try{g.buyForHouse('sofa');}catch(e){assert.ok(!/descoberta|conquista|marco/i.test((e as Error).message),(e as Error).message);}
});
