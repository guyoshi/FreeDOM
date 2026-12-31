import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isHomeBin,binKey,homeBinContent,wasteSchema,noWaste,installWaste,wasteCategory,contentYield} from '../packages/core/waste.ts';
import {actHouse,houseCatalog,noHouses,dropHouse} from '../packages/core/houses.ts';
import type {Wallet} from '../packages/core/houses.ts';
import {newGame} from './fixtures/island-game.ts';

const wallet:Wallet={coins:()=>1000,pay(){},material:()=>100,spend(){}};

test('a household bin cannot be moved, stored, removed or demolished until emptied',()=>{
  const catalog=houseCatalog({items:[{id:'lixeira_madeira',name:'Lixeira',w:1,h:1,place:'floor',groups:['Cozinha'],price:20}]}),houses=noHouses({lixeira_madeira:1});
  const act=(action:Parameters<typeof actHouse>[2])=>actHouse(houses,'home',action,wallet,catalog);
  act({type:'place',item:'lixeira_madeira',x:7,y:9});
  const h=houses.homes.home,index=h.furniture.findIndex(s=>s.item==='lixeira_madeira');
  assert.equal(isHomeBin(h.furniture[index].item),true);
  assert.equal(binKey(7,9),'7,9');
  h.binWaste={'7,9':2};
  assert.equal(homeBinContent(h,7,9),2);
  assert.throws(()=>act({type:'move',index,x:8,y:9}),/saco/);
  assert.throws(()=>act({type:'store',index}),/saco/);
  assert.throws(()=>act({type:'remove',inside:true,x:7,y:9}),/saco/);
  assert.throws(()=>dropHouse(houses,'home'),/lixeiras/);
  assert.equal(h.furniture[index].x,7);
  assert.equal(houses.stock.lixeira_madeira,0);
  h.binWaste['7,9']=0;
  act({type:'move',index,x:8,y:9});
  act({type:'store',index});
  assert.equal(houses.stock.lixeira_madeira,1);
});

test('one saved full bag and unfinished route survive a reload',()=>{
  const state=noWaste();
  state.bags.lina=1;state.routes.lina={site:'recycling-1',seq:7};state.bins.external=4;state.eating.lina=true;
  assert.deepEqual(wasteSchema.parse(structuredClone(state)),state);
});

test('waste pack only activates for a game with existing bins and rubbish art',()=>{
  const w=newGame('blank','Clean island'),project=w.project,rules=w.rules;
  installWaste(project,rules);
  assert.equal(project.settings?.waste,undefined);
  assert.equal(project.settings?.houses?.items?.some(x=>x.id==='lixeira_madeira')??false,false);
  // A project with the necessary content receives one reusable set of rules.
  project.economy={currencies:[{id:'coins',name:'Moedas',symbol:'M'} as never],items:[],inventory:{slots:15},warehouse:{slots:15},
    buildings:[{id:'lixeira',name:'Lixeira',icon:'🗑️',category:'estruturas',w:1,h:1,max:10,cost:[],hours:1,builders:1,pack:'ilha',prop:'arvore'}]};
  const pack=project.packs![0];pack.id='detritos';
  project.settings!.houses={items:[]};
  installWaste(project,rules);
  assert.equal((project.settings?.waste as {capacity?:number}|undefined)?.capacity,5);
  assert.equal(project.settings?.houses?.items?.filter(x=>x.id.startsWith('lixeira_')).length,8);
  assert.equal(rules.objectTypes.filter(x=>x.id==='tag-lixo').length,1);
  assert.equal(project.economy!.items.some(x=>x.id==='saco-lixo'),true);
  installWaste(project,rules);
  assert.equal(project.settings?.houses?.items?.filter(x=>x.id.startsWith('lixeira_')).length,8);
});

test('a bag knows what it is made of and sorts into fertiliser, fibre and coins',()=>{
  assert.equal(wasteCategory('detritos:casca'),'organico');
  assert.equal(wasteCategory('detritos:espinha'),'organico');
  assert.equal(wasteCategory('detritos:papel'),'fibra');
  assert.equal(wasteCategory('mare:garrafa'),'sucata');
  assert.equal(wasteCategory('mare:lata'),'sucata');
  assert.equal(wasteCategory('detritos:embalagem'),'resto');
  // 5 organic → 3 fertiliser, 2 paper → 1 fibre, 3 packaging → 3 coins.
  assert.deepEqual(contentYield({organico:5,fibra:2,resto:3}),{gives:[{item:'adubo',count:3},{item:'fibra',count:1}],money:3});
  // A configured sorting is respected.
  assert.deepEqual(contentYield({organico:4},{organico:{item:'adubo',per:4}} as never),{gives:[{item:'adubo',count:1}],money:0});
});
