import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';

/** Integration guarantees of the published progression stages (P126 origins,
 *  P128 achievements, P129 discoveries) through the real Game: rewards and
 *  milestone grants are handed over exactly once, old saves earn retroactively
 *  without retroactive milestone kits, and shop/house locks follow the origin.
 *  Fixture mirrors tests/progression-game.test.ts. */
const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const project=()=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const,
    milestones:{list:[{name:'Começo',grants:{madeira:2}},
        {name:'Segundo',grants:{madeira:3},required:[{kind:'residents',label:'Moradores',count:2}]}],
      offers:{pedra:99},house:{lanterna:99},
      origins:{'offer:pedra':{source:'discovery',ref:'rio'},'house:lanterna':{source:'discovery',ref:'rio'}},
      achievements:[{id:'vista',name:'Vista bonita',condition:{all:[{kind:'residents',label:'Moradores',count:1}]},
        rewards:{items:{pedra:4},unlocks:['building:torre']}}],
      discoveries:[{id:'rio',name:'Rio novo',condition:{all:[{kind:'stock',label:'Madeira guardada',count:1,items:['madeira']}]},
        rewards:{items:{pedra:1}}}]}},
  economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:50}],
    items:[{id:'madeira',name:'Madeira',icon:'🪵',category:'material' as const},
      {id:'pedra',name:'Pedra',icon:'🪨',category:'material' as const}],
    buildings:[],inventory:{slots:10,start:{madeira:1}},warehouse:{slots:10},
    shop:{title:'Loja',currency:'coins',offers:[{item:'pedra',name:'Pedra',price:5,count:1}]}},
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:1,y:1}]}});
const ticks=(g:Game,n=40)=>{for(let i=0;i<n;i++)g.tick();};
const kept=(g:Game,item:string)=>{const s=g.save().store;return (s?.inventory[item]??0)+(s?.warehouse[item]??0);};
const reload=(p:ReturnType<typeof project>,g:Game)=>new Game(p as never,rules,JSON.parse(JSON.stringify(g.save())));

test('integração: itens de conquista/descoberta entregues uma vez só, também após reload',()=>{
  const p=project(),g=new Game(p as never,rules);
  ticks(g);
  // Start 1 madeira + marco 1 grants 2; rewards pedra 4 (conquista) + 1 (descoberta).
  assert.equal(kept(g,'madeira'),3);assert.equal(kept(g,'pedra'),5);
  assert.deepEqual(g.save().milestones?.unlocks,['building:torre']);
  ticks(g);assert.equal(kept(g,'pedra'),5,'tick de novo não duplica recompensa');
  const g2=reload(p,g);ticks(g2);
  assert.equal(kept(g2,'pedra'),5,'reload não duplica recompensa');
  assert.deepEqual(g2.save().milestones?.unlocks,['building:torre'],'chave de unlock sem duplicar');
});

test('integração: grants do marco uma vez só ao avançar pela meta e após reload',()=>{
  const p=project();p.settings.milestones.list[1].required=[{kind:'residents',label:'Moradores',count:1}];
  const g=new Game(p as never,rules);
  assert.equal(kept(g,'madeira'),3,'marco 1 entrega o kit ao começar');
  ticks(g);
  assert.equal(g.save().milestones?.reached,2);
  assert.equal(kept(g,'madeira'),6,'marco 2 entrega o kit uma vez');
  const g2=reload(p,g);ticks(g2);
  assert.equal(kept(g2,'madeira'),6,'reload não repete grants');
});

test('integração: save antigo ganha conquista/descoberta retroativa, sem kit de marco retroativo',()=>{
  const p=project(),fresh=new Game(p as never,rules);
  const save=JSON.parse(JSON.stringify(fresh.save()));
  // Save de antes de P128/P129/grants: sem achievements, discoveries, unlocks nem granted.
  save.milestones={reached:2,tally:{},dishes:[]};
  const g=new Game(p as never,rules,save);ticks(g);
  const m=g.save().milestones;
  assert.ok(m?.achievements?.vista!==undefined&&m?.discoveries?.rio!==undefined,'retroativo pelo estado atual');
  assert.equal(kept(g,'pedra'),5,'itens da recompensa retroativa entregues');
  assert.equal(kept(g,'madeira'),3,'kit dos marcos já vividos não volta retroativo');
  const g2=reload(p,g);ticks(g2);
  assert.equal(kept(g2,'pedra'),5,'segundo reload não duplica');
});

test('integração: oferta da loja com origem descoberta só compra depois de descobrir',()=>{
  const p=project(),g=new Game(p as never,rules);
  const offer=p.economy.shop.offers[0];
  assert.equal(g.shopNow(p.economy.shop).offers.length,0,'oferta travada some da loja');
  assert.throws(()=>g.buyItem('coins',offer,'inventory' as never),/ainda não está disponível/);
  ticks(g); // descoberta 'rio' pela madeira guardada
  g.store!.money.coins=50;
  assert.deepEqual(g.shopNow(p.economy.shop).offers.map(o=>o.item),['pedra']);
  g.buyItem('coins',offer,'inventory' as never);
  assert.equal(kept(g,'pedra'),6,'5 de recompensa + 1 comprada');
});

test('integração: item de casa com origem descoberta destrava no catálogo ao descobrir',()=>{
  const p=project(),g=new Game(p as never,rules);
  const lanterna=()=>g.houseCatalog.items.find(i=>i.id==='lanterna');
  assert.equal(lanterna()?.locked,true,'lanterna travado antes da descoberta');
  assert.throws(()=>g.buyForHouse('lanterna'));
  ticks(g);
  assert.notEqual(lanterna()?.locked,true,'lanterna destravado depois da descoberta');
  try{g.buyForHouse('lanterna');}catch(e){assert.ok(!/descoberta|conquista|marco/i.test((e as Error).message),(e as Error).message);}
});

test('integração: notícia de conquista/descoberta aparece uma vez e seenMilestone limpa',()=>{
  const p=project(),g=new Game(p as never,rules);
  ticks(g);
  assert.deepEqual(g.progressNews().map(n=>n.key).sort(),['achievement:vista','discovery:rio']);
  g.seenMilestone();ticks(g);
  assert.deepEqual(g.progressNews(),[],'depois de vista, não volta a anunciar');
  const g2=reload(p,g);ticks(g2);
  assert.deepEqual(g2.progressNews(),[],'reload não reanuncia o já visto');
});
