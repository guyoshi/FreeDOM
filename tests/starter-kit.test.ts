import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {economySchema} from '../packages/core/storage.ts';
import {installStarterKit,grantItems,seedGiftFor} from '../packages/core/starter-kit.ts';

const items=['machado','seed-wheat','seed-carrot','seed-potato','semente-morango','cama_simples','mesa_pequena','cadeira','bau']
  .map(id=>({id,name:id,icon:'•',category:'other'}));

function islandProject(){
  const w=newGame('blank','Kit',16,10);
  w.project.economy=economySchema.parse({currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],items,
    inventory:{slots:9,start:{machado:1,'seed-wheat':3,'seed-carrot':2,cama_simples:1,mesa_pequena:1,cadeira:1,bau:1}},
    warehouse:{slots:9,start:{cama_simples:1}}}) as never;
  w.project.settings={...w.project.settings,control:'none',
    houses:{stock:{cama_simples:1,mesa_pequena:1,cadeira:1,bau:1}},
    milestones:{list:[{name:'Chegada'},{name:'Um teto'}]}} as typeof w.project.settings;
  return w;
}

test('kit inicial: só o machado, armazém vazio, semente do morador e móveis no Marco 2',()=>{
  const w=islandProject();
  assert.equal(installStarterKit(w.project),true);
  assert.deepEqual(w.project.economy!.inventory.start,{machado:1});
  assert.deepEqual(w.project.economy!.warehouse.start,{});
  assert.deepEqual(w.project.settings!.houses!.stock,{});
  assert.deepEqual(seedGiftFor(w.project,'noah'),{'seed-carrot':2},'Conélio, o coelho, traz cenoura');
  assert.deepEqual(seedGiftFor(w.project,'lina'),{'seed-wheat':3});
  assert.deepEqual(seedGiftFor(w.project,'desconhecido'),{'seed-wheat':3},'fallback');
  assert.deepEqual(w.project.settings!.milestones!.list[1].grants,
    {cama_simples:1,mesa_pequena:1,cadeira:1,bau:1});
  // Idempotente e dado autoral vence o padrão.
  w.project.settings!.milestones!.list[1].grants={cama_simples:2};
  installStarterKit(w.project);
  assert.equal(w.project.settings!.milestones!.list[1].grants!.cama_simples,2);
  assert.equal(w.project.settings!.milestones!.list[1].grants!.bau,1);
});

function make(model='ana'){
  const w=newGame('blank','Semente',16,10);
  w.project.economy=economySchema.parse({currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[{id:'axe',name:'Machado',icon:'🪓',category:'tool'},
      {id:'seed-a',name:'Semente A',icon:'🌱',category:'seed'},
      {id:'seed-b',name:'Semente B',icon:'🌱',category:'seed'},
      {id:'bed',name:'Cama',icon:'🛏',category:'other'}],
    inventory:{slots:9,start:{axe:1}},warehouse:{slots:9,start:{}}}) as never;
  w.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1},{id:'bia',name:'Bia',speed:5,scale:1}] as never;
  w.project.scene.entities=[{id:'player',name:'Jogador',x:3,y:3},
    {id:model,name:model,x:5,y:5,model}] as never;
  w.project.settings={...w.project.settings,control:'none',
    start:{residents:1,seedGift:{byResident:{ana:{'seed-a':3},bia:{'seed-b':2}},fallback:{'seed-a':1}}},
    milestones:{list:[{name:'Chegada'},{name:'Um teto',grants:{bed:1}}]}} as typeof w.project.settings;
  return {w,g:new Game(w.project,w.rules)};
}

test('começo só com machado; a semente varia com o morador inicial e vem uma vez só',()=>{
  const {w,g}=make('ana');
  assert.deepEqual(g.store!.inventory as Record<string,number>,{axe:1});
  assert.deepEqual(g.store!.warehouse,{});
  const line=g.talked('ana');
  assert.match(line??'',/3 × Semente A/);
  assert.equal(g.store!.inventory['seed-a'],3);
  assert.equal(g.talked('ana'),undefined,'segunda conversa não entrega de novo');
  assert.equal(g.store!.inventory['seed-a'],3);
  const again=new Game(w.project,w.rules,JSON.parse(JSON.stringify(g.save())));
  assert.equal(again.talked('ana'),undefined,'reload não duplica');
  assert.equal(again.store!.inventory['seed-a'],3);

  const other=make('bia').g;
  assert.match(other.talked('bia')??'',/2 × Semente B/);
  assert.equal(other.store!.inventory['seed-b'],2);
  assert.equal(other.store!.inventory['seed-a'],undefined);
});

test('kit da casa chega no Marco 2, uma vez só, e a notícia lista o que veio',()=>{
  const {w,g}=make();
  assert.equal(g.store!.inventory.bed,undefined,'sem cama no começo');
  g.devMilestone();
  assert.equal(g.store!.inventory.bed,1);
  assert.ok(g.milestoneView()!.news!.unlocked.some(u=>u.includes('Recebeu: Cama')));
  g.devMilestone(true);
  assert.equal(g.store!.inventory.bed,1,'avançar de novo não duplica');
  const again=new Game(w.project,w.rules,JSON.parse(JSON.stringify(g.save())));
  assert.equal(again.store!.inventory.bed,1,'reload não duplica');
});

test('save antigo: itens ficam, nada vem retroativo',()=>{
  const {w,g}=make();
  g.talked('ana');g.devMilestone();
  const save=JSON.parse(JSON.stringify(g.save()));
  // Save de antes do mecanismo: sem starterGift e sem granted.
  delete save.starterGift;delete save.milestones.granted;
  const again=new Game(w.project,w.rules,save);
  assert.equal(again.store!.inventory.axe,1);
  assert.equal(again.store!.inventory['seed-a'],3,'o que já tinha fica');
  assert.equal(again.store!.inventory.bed,1);
  assert.equal(again.talked('ana'),undefined,'já conversou: sem semente atrasada');
  again.devMilestone(true);
  assert.equal(again.store!.inventory.bed,1,'marco já alcançado não concede de novo');
  assert.equal(again.store!.inventory['seed-a'],3);
});

test('concessão nunca se perde: inventário cheio cai no armazém, os dois cheios ainda guarda',()=>{
  const store={money:{},inventory:{a:1} as Record<string,number>,warehouse:{b:1} as Record<string,number>};
  grantItems(store as never,{inventory:1,warehouse:1},{c:2});
  assert.equal(store.inventory.c,2,'acima dos espaços, mas não some');
  const room={money:{},inventory:{a:1} as Record<string,number>,warehouse:{} as Record<string,number>};
  grantItems(room as never,{inventory:1,warehouse:1},{c:2});
  assert.equal(room.warehouse.c,2);
});
