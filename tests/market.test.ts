import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,ILHA_PACK} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {marketChoices,pickMarket,marketMood,marketOffer,type Market} from '../packages/core/market.ts';
import {stepMood} from '../packages/core/mood.ts';

const PRODUCTS=[
  {item:'pirulito',price:30,cost:10,use:'hand' as const,capacity:10},
  {item:'biscoito',price:20,cost:8,use:'eat' as const,capacity:10},
  {item:'suco',price:25,cost:9,use:'drink' as const,capacity:10},
  {item:'bombom',price:40,cost:15,use:'gift' as const,capacity:10},
  {item:'caderninho',price:80,cost:35,use:'keep' as const,capacity:2}];

function make(extra:{activity?:object;blocked?:{x:number;y:number}[]}={}){
  const w=newGame('blank','Mercado',24,16),p=w.project;
  p.scene.entities=[{id:'a',name:'A',x:5,y:8},{id:'b',name:'B',x:6,y:8}];
  if(extra.blocked)p.scene.blocked=[...p.scene.blocked,...extra.blocked];
  p.settings={...p.settings,control:'none'} as typeof p.settings;
  p.routine={startHour:10,dayLengthMs:24*60*60000};
  const act=extra.activity??{label:'Passeando',at:[],stay:5};
  const routine={wake:6,sleep:22,rain:'stay' as const,woken:'upset' as const,periods:[{from:6,activities:[act]}]};
  p.daily={places:{},routines:{a:routine,b:routine}} as never;
  p.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:1000}],
    items:PRODUCTS.map(pr=>({id:pr.item,name:pr.item,icon:'🍬',category:'other' as const,
      ...(pr.use==='eat'||pr.use==='drink'?{eat:[{attribute:'food',delta:100}]}:{})})),
    inventory:{slots:15,start:{pirulito:2}},warehouse:{slots:50,start:{biscoito:1}},
    buildings:[{id:'mercado',name:'Mercado',icon:'🛍️',category:'estruturas',w:3,h:2,max:2,cost:[],hours:1,builders:1,
      pack:'ilha',prop:ILHA_PACK.props[0].id,market:{from:7,to:20,products:PRODUCTS}}]} as never;
  const first=new Game(p,w.rules),save=first.save();
  save.builds=[{id:'mercado-1',building:'mercado',mapId:p.scene.id,x:10,y:5,progress:1,total:1,paid:true,done:true}];
  save.purses={a:500,b:500};
  if(save.store)save.store.money.coins=1000; // explicit balance: new games start at 0
  return {w,g:new Game(p,w.rules,save)};
}
const till=(g:Game)=>g.store!.money.coins;
const shelf=(g:Game,item:string)=>g.marketView('mercado-1')!.products.find(p=>p.item===item)!.stock;

test('choices: no money, empty shelf, disliked and full bag only shorten the list',()=>{
  const m:Market={products:PRODUCTS},full={pirulito:3,biscoito:3,suco:3,bombom:3,caderninho:2};
  assert.equal(marketChoices(m,full,0).length,0,'sem dinheiro, sem compra e sem punição');
  assert.equal(marketChoices(m,{},500).length,0,'prateleira vazia');
  assert.ok(!marketChoices(m,full,500,{taste:i=>i==='pirulito'?-1:0}).some(c=>c.product.item==='pirulito'));
  const carried=marketChoices(m,full,500,{bagRoom:()=>false}).map(c=>c.product.item);
  assert.deepEqual(carried.sort(),['biscoito','suco'],'comer e beber não precisam de mochila');
  // A saver keeps one treat to a small share of the purse; a favourite may break it.
  const saver=marketChoices(m,full,100,{share:.15}).map(c=>c.product.item);
  assert.ok(!saver.includes('caderninho')&&!saver.includes('bombom'));
  assert.ok(marketChoices(m,full,100,{share:.15,taste:i=>i==='caderninho'?2:0}).some(c=>c.product.item==='caderninho'));
  assert.equal(pickMarket([],.5),undefined);
  assert.ok(pickMarket(marketChoices(m,full,500),0));
});

test('mood from a market is positive only',()=>{
  assert.equal(marketMood(false,false),0);assert.equal(marketMood(true,false),25);assert.equal(marketMood(true,true),50);
  const base={day:1,hour:10,asleep:false,free:true,talent:false,wet:false,storm:false,sheltered:false,byFire:false,rain:0};
  assert.equal(stepMood({},base).shift,0);
  assert.equal(stepMood({},{...base,market:50}).shift,50);
  assert.equal(stepMood({},{...base,market:-50}).shift,0,'nunca pune');
});

test('stocking takes community stock first, then wholesale from the till',()=>{
  const {g}=make();
  assert.deepEqual(g.stockMarket('mercado-1','pirulito',5),{own:2,bought:3,spent:30});
  assert.equal(till(g),970);assert.equal(shelf(g,'pirulito'),5);
  assert.equal(g.store!.inventory.pirulito,undefined);
  assert.throws(()=>g.stockMarket('mercado-1','caderninho',3),/só cabe mais 2/);
  assert.equal(shelf(g,'caderninho'),0,'nada entrou no erro');
  g.stockMarket('mercado-1','caderninho',2);
  g.unstockMarket('mercado-1','caderninho',1);
  assert.equal(shelf(g,'caderninho'),1);assert.equal(g.store!.warehouse.caderninho,1);
  assert.throws(()=>g.stockMarket('mercado-1','biscoito',999),/cheia|só cabe/);
});

test('buying pays the purse into the till and delivers by use',()=>{
  const {g}=make();
  g.stockMarket('mercado-1','pirulito',3);
  const before=till(g),got=g.buyAtMarket('a','mercado-1');
  assert.equal(got.bought,true);assert.equal(got.item,'pirulito');
  assert.equal(g.purseOf('a'),470);assert.equal(till(g),before+30);assert.equal(shelf(g,'pirulito'),2);
  assert.equal(g.sim.state().agents.a.inventory.pirulito,1,'na mão/mochila');
  // Eating on the spot: not left in the bag.
  const {g:g2}=make();g2.stockMarket('mercado-1','biscoito',2);
  assert.equal(g2.buyAtMarket('a','mercado-1').item,'biscoito');
  assert.equal(g2.sim.state().agents.a.inventory.biscoito,undefined);
  assert.ok(g2.sim.eating('a'),'comendo');
  // Kept to give away, and a personal object.
  const {g:g3}=make();g3.stockMarket('mercado-1','bombom',1);
  assert.equal(g3.buyAtMarket('b','mercado-1').item,'bombom');
  assert.equal(g3.sim.state().agents.b.inventory.bombom,1);
});

test('no money, empty shelf and the last unit never charge anyone',()=>{
  const {g}=make();
  assert.deepEqual(g.buyAtMarket('a','mercado-1'),{bought:false,reason:'prateleira-vazia'});
  assert.equal(g.purseOf('a'),500);
  g.stockMarket('mercado-1','pirulito',1);
  assert.equal(g.buyAtMarket('a','mercado-1').bought,true);
  const tillAfter=till(g);
  assert.equal(g.buyAtMarket('b','mercado-1').bought,false,'o segundo encontra a prateleira vazia');
  assert.equal(g.purseOf('b'),500);assert.equal(till(g),tillAfter);
  const {g:poor}=make();poor.stockMarket('mercado-1','pirulito',2);
  // Drain the purse through a save, the way a resident with nothing arrives.
  const save=poor.save();save.purses={a:5,b:0};
  const broke=new Game(poor.project,poor.rules,save),before=till(broke);
  assert.deepEqual(broke.buyAtMarket('a','mercado-1'),{bought:false,reason:'sem-dinheiro'});
  assert.equal(broke.purseOf('a'),5);assert.equal(till(broke),before);assert.equal(shelf(broke,'pirulito'),2);
});

test('a full bag skips carried goods but still allows eating',()=>{
  const {g}=make();
  for(let i=0;i<12;i++)g.sim.changeItem('a','traste-'+i,1);
  g.stockMarket('mercado-1','caderninho',1);
  assert.equal(g.buyAtMarket('a','mercado-1').bought,false);
  assert.equal(g.purseOf('a'),500);assert.equal(shelf(g,'caderninho'),1);
  g.stockMarket('mercado-1','suco',1);
  assert.equal(g.buyAtMarket('a','mercado-1').item,'suco');
});

test('shelf and purses survive save/load; an old save without them loads',()=>{
  const {w,g}=make();
  g.stockMarket('mercado-1','pirulito',4);g.buyAtMarket('a','mercado-1');
  const again=new Game(w.project,w.rules,g.save());
  assert.equal(shelf(again,'pirulito'),3);assert.equal(again.purseOf('a'),470);
  const old=g.save();delete old.store!.market;delete old.purses;
  const loaded=new Game(w.project,w.rules,old);
  assert.equal(shelf(loaded,'pirulito'),0);assert.equal(loaded.purseOf('a'),0);
});

test('in free time a resident walks to the market and buys on arrival, once a day',()=>{
  const {g}=make();g.stockMarket('mercado-1','pirulito',5);
  let bought=false;
  for(let i=0;i<3000&&!bought;i++){g.tick();bought=g.purseOf('a')<500;}
  assert.ok(bought,'a foi ao mercado e comprou');
  assert.equal(shelf(g,'pirulito'),4);
  const purse=g.purseOf('a');
  for(let i=0;i<600;i++)g.tick();
  assert.equal(g.purseOf('a'),purse,'sem visita repetitiva no mesmo dia');
});

test('an order on the way cancels the visit with nothing charged',()=>{
  const {g}=make();g.stockMarket('mercado-1','pirulito',5);
  for(let i=0;i<600&&!/mercado/.test(g.characters().find(c=>c.id==='a')!.label);i++)g.tick();
  assert.match(g.characters().find(c=>c.id==='a')!.label,/mercado/,'a caminho');
  g.direct('a',{x:2,y:12});
  for(let i=0;i<900;i++)g.tick();
  assert.equal(g.purseOf('a'),500);assert.equal(shelf(g,'pirulito'),5);
});

test('a meal block is never replaced by the market',()=>{
  const {g}=make({activity:{label:'Almoçando',at:[],stay:5,meal:true}});
  g.stockMarket('mercado-1','pirulito',5);
  for(let i=0;i<900;i++)g.tick();
  assert.equal(g.purseOf('a'),500);assert.equal(shelf(g,'pirulito'),5);
});

test('no path to the market means no visit and no charge',()=>{
  const ring=[{x:9,y:4},{x:10,y:4},{x:11,y:4},{x:12,y:4},{x:13,y:4},{x:9,y:5},{x:13,y:5},
    {x:9,y:6},{x:13,y:6},{x:9,y:7},{x:10,y:7},{x:11,y:7},{x:12,y:7},{x:13,y:7}];
  const {g}=make({blocked:ring});g.stockMarket('mercado-1','pirulito',5);
  for(let i=0;i<900;i++)g.tick();
  assert.equal(g.purseOf('a'),500);assert.equal(shelf(g,'pirulito'),5);
});

test('rotating assortment: staples stay, rotating goods come and go, slots cap them',async()=>{
  const {marketOffer,marketToday}=await import('../packages/core/market.ts');
  const m:Market={rotationDays:2,slots:2,products:[
    {item:'pirulito',price:30,cost:10,use:'hand'},
    ...['a','b','c','d','e','f'].map(item=>({item,price:20,cost:8,use:'eat' as const,chance:80}))]};
  const days=new Set<string>();
  for(let day=1;day<=28;day++){
    const offers=marketOffer(m,{day,seed:'ilha:mercado-1'});
    assert.ok(offers[0].available,'o básico está sempre');
    assert.ok(offers.filter(o=>o.available).length<=3,'no máximo 2 rotativos');
    assert.deepEqual(marketOffer(m,{day,seed:'ilha:mercado-1'}),offers,'mesmo dia, mesma prateleira');
    days.add(offers.filter(o=>o.available).map(o=>o.product.item).join(','));
  }
  assert.ok(days.size>3,'o sortimento muda de verdade: '+[...days].join(' | '));
  assert.ok(marketToday(m,marketOffer(m,{day:1,seed:'x'})).products.every(p=>p.item==='pirulito'||'abcde f'.includes(p.item)));
});

test('prices wander with swing, season, rarity and inflation, never below zero',async()=>{
  const {marketOffer}=await import('../packages/core/market.ts');
  const m:Market={swing:20,inflation:10,products:[
    {item:'suco',price:100,cost:40,use:'drink',seasons:['verao']},
    {item:'caderninho',price:100,cost:40,use:'keep'}]};
  const summer=marketOffer(m,{day:1,season:'verao',seed:'s',rarity:()=>undefined});
  const winter=marketOffer(m,{day:1,season:'inverno',seed:'s',rarity:()=>undefined});
  assert.ok(summer[0].available&&!winter[0].available,'fora de época não se oferece');
  assert.ok(summer[0].price<100,'na época sai mais barato');
  const prices=new Set<number>();
  for(let day=1;day<=30;day++)prices.add(marketOffer(m,{day,season:'verao',seed:'s'})[1].price);
  assert.ok(prices.size>5,'o preço passeia dia a dia');
  const year1=marketOffer(m,{day:1,seed:'s',swing:0} as never)[1].price;
  const plain:Market={inflation:10,products:m.products};
  assert.equal(marketOffer(plain,{day:1,seed:'s'})[1].price,100);
  assert.ok(marketOffer(plain,{day:85,seed:'s',yearDays:84})[1].price>=110,'um ano depois, inflação');
  const rare=marketOffer(plain,{day:1,seed:'s',rarity:()=>'lendario'})[1].price;
  assert.equal(rare,200,'raridade encarece');
  assert.ok(year1>0);
test('promoção do dia: mesmo dia mesmo corte, teto de produtos, preço do dia já com desconto',()=>{
  const m:Market={promo:{chance:100,off:25,max:2},products:PRODUCTS};
  const ctx={day:7,season:'verao',seed:'s',yearDays:84};
  const a=marketOffer(m,ctx),b=marketOffer(m,ctx);
  assert.deepEqual(a,b,'mesmo dia, mesma promoção');
  const onSale=a.filter(o=>o.promo);
  assert.equal(onSale.length,2,'no máximo 2 em promoção');
  for(const o of onSale){
    assert.equal(o.promo,25);
    assert.ok(o.listPrice!==undefined,'a tela mostra o preço de antes');
    assert.equal(o.price,Math.round(o.listPrice!*(100-25)/100));
    assert.ok(o.price<o.listPrice!);
  }
  const none=marketOffer(m,{...ctx,day:8});
  assert.ok(none.length===a.length);
});

test('mais vendidos: a compra do morador vira ranking da loja e vai para o save',()=>{
  const {g}=make();g.stockMarket('mercado-1','pirulito',4);g.stockMarket('mercado-1','biscoito',2);
  g.buyAtMarket('a','mercado-1');g.buyAtMarket('b','mercado-1');
  const sold=g.marketView('mercado-1')!.bestSellers!;
  assert.ok(sold.length>=1,'há um mais vendido');
  assert.ok(sold[0].count>=1);
  const again=new Game(g.project,g.rules,g.save());
  assert.deepEqual(again.marketView('mercado-1')!.bestSellers,sold,'o ranking vai para o save');
});

});
