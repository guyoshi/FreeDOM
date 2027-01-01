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

test('P130: novos contadores medem estado atual (estoque, coleção, corações, habilidade, céu, estação, decoração, animais)',()=>{
  const p=project() as any;
  p.settings.calendar={months:['a','b','c','d'],daysPerMonth:1,format:'{day} {month}',
    seasons:[{id:'s1',name:'S1',from:1},{id:'s2',name:'S2',from:2},{id:'s3',name:'S3',from:3},{id:'s4',name:'S4',from:4}]};
  p.settings.sky={dayNight:true,weather:{periodHours:12,day:{rain:100,storm:0},night:{rain:100,storm:0}}};
  p.economy.items.push({id:'minerio-ferro',name:'Minério de ferro',icon:'⛏️',category:'material',price:3});
  p.economy.items[0].price=2;
  p.economy.inventory.start={madeira:5,'minerio-ferro':7};
  p.settings.milestones.when={pedra:{rain:true}};delete p.settings.milestones.origins['offer:pedra'];p.settings.milestones.offers={};
  const goal=(kind:string,count:number,of?:string)=>({kind,label:kind,count,...(of?{of}:{})});
  p.settings.milestones.discoveries=[
    {id:'estoque',name:'Estoque',condition:{all:[goal('stock',11)]}},
    {id:'minerios',name:'Minérios',condition:{all:[goal('stock',7,'minerals')]}},
    {id:'obras',name:'Obras',condition:{all:[goal('built',2)]}},
    {id:'colecao',name:'Coleção',condition:{all:[goal('collection',3)]}},
    {id:'coracoes',name:'Corações',condition:{all:[goal('hearts',4)]}},
    {id:'confianca',name:'Confiança',condition:{all:[goal('hearts',3,'max')]}},
    {id:'habilidade',name:'Habilidade',condition:{all:[goal('skills',1,'2')]}},
    {id:'chuva',name:'Chuva',condition:{all:[goal('weather',1,'rain')]}},
    {id:'estacoes',name:'Estações',condition:{all:[goal('seasons',4)]}},
    {id:'decoracao',name:'Decoração',condition:{all:[goal('decor',2)]}},
    {id:'animais',name:'Animais',condition:{all:[goal('animals',1)]}},
    {id:'vendas',name:'Vendas',condition:{all:[goal('tally',2,'sales')]}},
    {id:'janela',name:'Janela',condition:{all:[goal('tally',1,'windowBuys')]}},
    {id:'cedo',name:'Cedo demais',condition:{all:[goal('stock',999)]}}];
  const g=new Game(p,rules) as any;
  g.builds.push({id:'b1',building:'torre',mapId:'a',x:0,y:0,done:true,progress:1,total:1,paid:true},
    {id:'b2',building:'ponte',mapId:'a',x:1,y:0,done:true,progress:1,total:1,paid:true});
  g.collection={'item:madeira':{count:5,day:1,seen:true},'item:pedra':{count:1,day:1,seen:true},'recipe:x':{count:1,day:1,seen:true}};
  g.friends={'ana|bia':{points:54}}; // 3 friendship hearts
  const ana=g.sim.agentsView.ana;ana.attributes.trust=600; // 3 trust hearts, 2 beyond the start
  ana.train={xp:0,bars:0,points:0,spent:{pesca:250},done:{pesca:20},seen:[]}; // pesca level 2
  g.changes.day=4;
  g.houses.homes={casa1:{level:1,kit:['cama'],wall:'m',roof:'p',door:'s',window:'q',yard:'t',wallColor:'m',roofColor:'a',doorColor:'v',windowColor:'c',
    decor:[{item:'vaso',x:0,y:0}],furniture:[{item:'cama',x:0,y:0},{item:'mesa',x:1,y:0}]}};
  g.farm.push({id:'f1',mapId:'a',species:'galinha',x:1,y:1,home:{x:1,y:1},facing:'down',action:'idle',wait:0});
  g.store.money.coins=50;
  g.sellItem('inventory','madeira',2);
  g.buyItem('coins',{item:'pedra',name:'Pedra',price:5,count:1},'inventory');
  for(let i=0;i<20;i++)g.achieve([]);
  const got=Object.keys(g.milestones.discoveries).sort();
  assert.deepEqual(got,['animais','chuva','colecao','confianca','coracoes','decoracao','estacoes','estoque','habilidade','janela','minerios','obras','vendas']);
  g.farm.length=0; // fixture animal is not a configured species; the discovery is already earned
  // Earned once: a reload keeps them and never re-grants.
  const again=new Game(p,rules,JSON.parse(JSON.stringify(g.save()))) as any;
  for(let i=0;i<20;i++)again.achieve([]);
  assert.deepEqual(Object.keys(again.milestones.discoveries).sort(),got);
});
