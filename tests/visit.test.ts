import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {visitAsk,visitAsks,visitSchema,visitorsSchema,visitorAt} from '../packages/core/visit.ts';
import type {Visitors} from '../packages/core/visit.ts';

const DAY=24*60_000,HOUR=DAY/24;
const spot={id:'praia',from:{x:18,y:12},shore:{x:18,y:10},land:{x:18,y:9},camp:{x:16,y:8}};
const base={first:1,hour:9,stayDays:3,leaveHour:3,again:3,
  tent:'abrigos:tenda',fire:'utilidades:fogueira',
  boats:{up:'barcos:b',down:'barcos:b',left:'barcos:b',right:'barcos:b'},
  wishes:[{item:'maca',count:1}],spots:[spot]};
const make=(visitors:object,start=8)=>{
  const w=newGame('blank','Vila',20,14);
  w.project.scene.entities=[
    {id:'player',name:'Jogador',x:2,y:2},
    {id:'lina',name:'Tavares',model:'lina',x:4,y:4},
    {id:'noah',name:'Conélio',model:'noah',x:5,y:4},
    {id:'mira',name:'Mira',model:'mira',x:6,y:4}];
  w.project.characters=[{id:'lina',name:'Tavares',speed:5,scale:1},{id:'noah',name:'Conélio',speed:5,scale:1},{id:'mira',name:'Mira',speed:5,scale:1}] as never;
  w.project.settings={...w.project.settings,control:'none',start:{residents:1},visitors:{...base,...visitors}} as typeof w.project.settings;
  w.project.routine={startHour:start,dayLengthMs:DAY};
  const g=new Game(w.project,w.rules,undefined,()=>0);
  return {w,g};
};
const run=(g:Game,hours:number)=>{for(let i=0;i<Math.round(hours*HOUR/300);i++)g.tick();};

test('o visitante pede um item ou uma missão, nunca os dois nem nenhum',()=>{
  const rules=visitorsSchema.parse(base) as Visitors;
  assert.equal(visitAsks(rules),1);
  assert.deepEqual(visitAsk(rules,0),{wish:{item:'maca',count:1}});
  const mission={label:'Colha 2 vezes',kind:'tally',of:'harvest',count:2,icon:'🌳'};
  const both=visitorsSchema.parse({...base,missions:[mission]}) as Visitors;
  assert.equal(visitAsks(both),2);
  assert.equal(visitAsk(both,0).wish?.item,'maca');
  assert.deepEqual(visitAsk(both,1).mission,mission);
  assert.throws(()=>visitorsSchema.parse({...base,wishes:[]}),/item ou uma missão/);
  assert.throws(()=>visitSchema.parse({who:'lina',spot:'praia',day:1}),/não os dois/);
  assert.throws(()=>visitSchema.parse({who:'lina',spot:'praia',day:1,wish:{item:'maca',count:1},mission}),/não os dois/);
  assert.equal(visitSchema.parse({who:'lina',spot:'praia',day:1,mission}).mission?.kind,'tally');
  assert.equal(visitSchema.parse({who:'lina',spot:'praia',day:1,wish:{item:'maca',count:1}}).wish?.item,'maca');
});

test('barco traz um item; entregar convence e o visitante fica',()=>{
  const {g}=make({});
  run(g,1.2);
  const v=g.visitor;assert.ok(v,'o barco chegou');
  assert.equal(v.wish?.item,'maca');
  assert.equal(g.visitorMission(),undefined);
  assert.throws(()=>g.welcomeVisitor('maca'),/Quer 1 maca/);
  g.store={money:{},inventory:{maca:2},warehouse:{}};
  assert.throws(()=>g.welcomeVisitor('coco'),/Quer 1 maca/);
  g.welcomeVisitor('maca');
  assert.equal(g.store.inventory.maca,1,'só uma maçã é entregue');
  assert.equal(g.visitor,undefined,'agora mora na ilha');
  assert.equal(g.save().visits?.joined,1);
});

test('missão do visitante: o anel enche e o convite não gasta item',()=>{
  const missions=[{label:'Guarde 3 maçãs',kind:'stock',items:['maca'],count:3,icon:'🌳'}];
  const {w,g}=make({wishes:undefined,missions});
  assert.ok(visitorsSchema.parse({...base,wishes:undefined,missions}));
  run(g,1.2);
  const v=g.visitor;assert.ok(v?.mission,'pediu uma missão');
  assert.equal(v.wish,undefined);
  assert.deepEqual(g.visitorMission(),{label:'Guarde 3 maçãs',have:0,count:3,done:false});
  assert.throws(()=>g.welcomeVisitor(),/Guarde 3 maçãs: 0 de 3/);
  g.store={money:{},inventory:{maca:2},warehouse:{}};
  assert.deepEqual(g.visitorMission(),{label:'Guarde 3 maçãs',have:2,count:3,done:false});
  assert.throws(()=>g.welcomeVisitor(),/Guarde 3 maçãs: 2 de 3/);
  g.store.inventory.maca=3;
  assert.equal(g.visitorMission()?.done,true);
  const saved=JSON.parse(JSON.stringify(g.save()));
  const again=new Game(w.project,w.rules,saved);
  assert.equal(again.visitor?.mission?.label,'Guarde 3 maçãs','a missão vai para o save');
  again.store={money:{},inventory:{maca:3},warehouse:{}};
  assert.equal(again.visitorMission()?.done,true,'o progresso conta com o que está guardado');
  again.welcomeVisitor();
  assert.equal(again.visitor,undefined,'a missão cumprida convida');
  assert.equal(again.store?.inventory.maca,3,'a missão não gasta o item');
  assert.equal(again.save().visits?.joined,1);
});

test('quem não foi convidado parte e outro barco vem depois',()=>{
  const {g}=make({stayDays:1,again:1});
  run(g,1.2);
  assert.ok(g.visitor,'chegou no primeiro dia');
  run(g,20);
  assert.equal(g.visitor,undefined,'partiu de madrugada');
  assert.equal(g.save().visits?.joined ?? 0,0);
  assert.equal(g.save().visits?.next,3,'outro barco três dias depois de quem partiu');
  run(g,30);
  assert.ok(g.visitor,'o barco seguinte chegou');
});

test('clicar no visitante novo ou no barco dele fala com ele',()=>{
  // Camp at 16,8: the whole sprite, head included, is clickable.
  assert.equal(visitorAt(spot,16.5,7.4),true,'na cabeça');
  assert.equal(visitorAt(spot,16.5,8.6),true,'no corpo');
  assert.equal(visitorAt(spot,15.2,8.6),false,'ao lado não');
  // The boat at the shore 18,10, drawn 2x2.
  assert.equal(visitorAt(spot,18.6,10.6),true,'no barco');
  assert.equal(visitorAt(spot,19.6,11.6),true,'na outra metade do barco');
  assert.equal(visitorAt(spot,18.6,13),false,'longe do barco não');
});
