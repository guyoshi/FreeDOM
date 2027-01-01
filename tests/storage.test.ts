import test from 'node:test';
import assert from 'node:assert/strict';
import {buy,economySchema,itemDescription,newStore,sell,sellsFrom,transfer,slotsUsed} from '../packages/core/storage.ts';
import {Simulation} from '../packages/core/simulation.ts';
const economy=economySchema.parse({currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:5}],items:[],
  inventory:{slots:2,start:{seed:3}},warehouse:{slots:4,start:{berry:10,wood:5,stone:2}}});
test('transfers several items at once and respects the slot limit',()=>{
  const start=newStore(economy);
  const next=transfer(start,economy,'warehouse',{berry:4});
  assert.deepEqual(next.inventory,{seed:3,berry:4});assert.equal(next.warehouse.berry,6);
  assert.throws(()=>transfer(start,economy,'warehouse',{berry:1,wood:1}),/cheio/);
  assert.deepEqual(start.inventory,{seed:3},'a refused transfer changes nothing');
  assert.equal(slotsUsed(transfer(next,economy,'inventory',{berry:4}).inventory),1);
  assert.throws(()=>transfer(start,economy,'warehouse',{stone:3}));
});
test('gathered things stay in the bag; recipes use the bag and the shared stock',()=>{
  const project={schemaVersion:1,id:'p',title:'P',scene:{id:'m',width:4,height:2,tileSize:48,tiles:Array(8).fill('grass'),blocked:[],
    entities:[{id:'ana',name:'Ana',x:0,y:0}],objects:[{id:'bush',type:'bush',x:2,y:0},{id:'pot',type:'pot',x:0,y:1}]}};
  const rules={schemaVersion:1,attributes:[],autonomy:[],objectTypes:[
    {id:'bush',label:'Arbusto',interactions:[{id:'pick',label:'Colher',work:1,requires:[],gives:[{item:'berry',count:2}],effects:[],cooldown:0}]},
    {id:'pot',label:'Panela',interactions:[{id:'cook',label:'Cozinhar',work:1,requires:[{item:'berry',count:3}],gives:[],effects:[],cooldown:0}]}]};
  const shared:Record<string,number>={berry:1};
  const sim=new Simulation(project,rules,undefined,{count:i=>shared[i]??0,accepts:()=>true,add:(i,d)=>{shared[i]=(shared[i]??0)+d;}});
  sim.order({kind:'interact',agentId:'ana',objectId:'bush',interaction:'pick'});
  for(let i=0;i<10;i++)sim.tick();
  assert.equal(shared.berry,1);assert.deepEqual(sim.agentState('ana')!.inventory,{berry:2});
  sim.order({kind:'interact',agentId:'ana',objectId:'pot',interaction:'cook'});
  for(let i=0;i<10;i++)sim.tick();
  assert.equal(shared.berry,0);assert.equal(sim.agentState('ana')!.inventory.berry,0);
});
test('selling takes the items and pays the first currency',()=>{
  const e={...economy,items:[{id:'berry',name:'Fruta',icon:'🫐',category:'crop' as const,price:3}]};
  // A new game starts 0/0; this sale starts from an explicit balance.
  const next=sell({...newStore(e),money:{coins:5}},e,'warehouse','berry',4);
  assert.equal(next.money.coins,17);assert.equal(next.warehouse.berry,6);
  assert.throws(()=>sell(newStore(e),e,'warehouse','wood',1));
});
test('buying pays, respects money and slots, and only uses catalogued items',()=>{
  const e={...economy,items:[{id:'bread',name:'Pão',icon:'🍞',category:'crafted' as const}]},offer={item:'bread',name:'Pão',price:2,count:3};
  const funded={...newStore(e),money:{coins:5}};
  const next=buy(funded,e,'coins',offer);
  assert.equal(next.money.coins,3);assert.equal(next.inventory.bread,3);
  assert.throws(()=>buy(funded,e,'coins',{...offer,price:6}),/insuficiente/);
  assert.throws(()=>buy({...funded,inventory:{a:1,b:1}},e,'coins',offer),/cheio/);
  assert.equal(sellsFrom(e,{title:'x',currency:'coins',offers:[offer]}),true);
  assert.equal(sellsFrom(e,{title:'x',currency:'moeda',offers:[offer]}),false);
});

test('every item has one description, authored first, for every screen',()=>{
  const item=(extra:object)=>({id:'x',name:'X',icon:'📦',category:'other' as const,...extra});
  assert.equal(itemDescription(item({description:'Escrita no dado.'})),'Escrita no dado.');
  assert.match(itemDescription(item({id:'machado',name:'Machado',category:'tool'})),/cortar/);
  assert.match(itemDescription(item({id:'picareta',name:'Picareta',category:'tool'})),/minerar/);
  assert.match(itemDescription(item({id:'regador',name:'Regador',category:'tool'})),/molhar/);
  assert.match(itemDescription(item({id:'seed-carrot',name:'Semente de cenoura',category:'seed'})),/cenoura/);
  assert.match(itemDescription(item({id:'sopa',name:'Sopa',category:'crafted',eat:[{attribute:'food',delta:1}]})),/comer/);
  assert.match(itemDescription(item({id:'madeira',name:'Madeira',category:'material'})),/construir/);
  for(const category of ['crop','material','crafted','seed','tool','other'] as const)
    assert.ok(itemDescription(item({category})).length>10,category+' tem descrição');
});
