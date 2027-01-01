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

import {NotificationCenter} from '../packages/core/notifications.ts';
test('regressão: duas descobertas e duas conquistas no mesmo tick anunciam em sequência, sem perder nem repetir',()=>{
  const p=project();
  p.settings.milestones.achievements.push({id:'vista2',name:'Outra vista',
    condition:{all:[{kind:'residents',label:'Moradores',count:1}]},rewards:{items:{pedra:2},unlocks:[]}});
  p.settings.milestones.discoveries.push({id:'rio2',name:'Outro rio',
    condition:{all:[{kind:'stock',label:'Madeira guardada',count:1,items:['madeira']}]},rewards:{items:{pedra:3}}});
  const g=new Game(p as never,rules);
  ticks(g);
  assert.equal(kept(g,'pedra'),10,'recompensas das quatro entregues uma vez (4+2+1+3)');
  const news=g.progressNews();
  assert.deepEqual(news.map(n=>n.key).sort(),
    ['achievement:vista','achievement:vista2','discovery:rio','discovery:rio2'],
    'as quatro ficam pendentes, nenhuma some atrás da primeira');
  // Confirmar o popup de um marco não apaga notícia de conquista/descoberta ainda não mostrada.
  g.seenMilestone('milestone:2:Segundo');
  assert.equal(g.progressNews().length,4);
  // Reload com a fila cheia: continua pendente e recompensa não repete.
  const g2=reload(p,g);ticks(g2);
  assert.equal(g2.progressNews().length,4,'fila de notícias sobrevive ao reload');
  assert.equal(kept(g2,'pedra'),10,'reload não repete recompensa');
  // Fila central: bloqueada segura tudo; livre anuncia uma por vez, em sequência.
  const center=new NotificationCenter();
  for(const n of g2.progressNews())center.enqueue({...n,priority:8});
  assert.equal(center.take(true),undefined,'pausa/cutscene/diálogo segura a fila');
  assert.equal(center.waiting,4);
  const shown:string[]=[];
  for(let next=center.take(false);next;next=center.take(false)){
    shown.push(next.key);
    g2.seenMilestone(next.key); // Continuar do popup / fim do aviso superior baixa só aquela
    center.complete(next.key);
    assert.equal(g2.progressNews().length,4-shown.length,'baixa é por notícia, não da fila inteira');
  }
  assert.deepEqual(shown,['discovery:rio','discovery:rio2','achievement:vista','achievement:vista2'],
    'descobertas primeiro (popup com Continuar), conquistas depois, ordem de ganho dentro de cada tipo');
  assert.deepEqual(g2.progressNews(),[]);
  const g3=reload(p,g2);ticks(g3);
  assert.deepEqual(g3.progressNews(),[],'depois de anunciadas, reload não reanuncia');
  assert.equal(kept(g3,'pedra'),10);
});

test('regressão: save antigo com newsDiscovery único continua anunciando e baixa por chave',()=>{
  const p=project(),fresh=new Game(p as never,rules);
  const save=JSON.parse(JSON.stringify(fresh.save()));
  save.milestones={reached:1,tally:{},dishes:[],achievements:{vista:2},discoveries:{rio:3},newsDiscovery:'rio'};
  const g=new Game(p as never,rules,save);
  assert.deepEqual(g.progressNews().map(n=>n.key),['discovery:rio']);
  g.seenMilestone('discovery:rio');
  assert.deepEqual(g.progressNews(),[]);
});
