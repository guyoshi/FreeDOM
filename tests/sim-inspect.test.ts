/** Lote E, item E3: inspeção legível do jogo e cenários em lote.
 *  Gate: inventário, tarefas e economia legíveis; o lote compara estados. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {runSimulation} from '../packages/core/sim-runner.ts';
import {inspectView,inspectText} from '../packages/core/sim-inspect.ts';
import {diffStates,runBatch} from '../packages/core/sim-batch.ts';
import {run} from '../tools/inspect.ts';

const workspace=()=>newGame('farm','Inspeção',24,16);

test('E3: a vista diz quem está no mapa, o que faz e o que carrega',()=>{
  const w=workspace();
  const result=runSimulation(w,{days:2,seed:1,dayLengthMs:120000});
  const view=inspectView(result.state,w.project);
  assert.equal(view.totals.people,3,'as três pessoas do modelo');
  assert.equal(view.people.length,3);
  assert.ok(view.people.every(p=>p.name&&p.id),'cada pessoa tem nome e id');
  assert.ok(view.people.every(p=>typeof p.activity==='string'),'e o que está fazendo');
  assert.equal(view.store.measured,false,'modelo sem economia: a vista diz que não mediu');
  assert.ok(view.store.note);
  assert.equal(view.totals.sites,0);
  const text=inspectText(view);
  assert.match(text,/^Dia 3, hora /);
  assert.match(text,/Gente \(3\):/);
  assert.match(text,/mochila: /);
  assert.match(text,/Economia: /);
  assert.match(text,/Obras \(0\):\n  nenhuma obra/);
});

test('E3: com economia, armazém e moedas saem com o nome que o jogador vê',()=>{
  const w=workspace();
  const economy={currencies:[{id:'coins',name:'Moedas',icon:'M',initial:7}],
    items:[{id:'madeira',name:'Madeira',icon:'W',category:'material'}],
    inventory:{slots:8,start:{}},warehouse:{slots:12,start:{madeira:5,pedra:2}}};
  const ws={project:{...w.project,economy},rules:w.rules} as unknown as typeof w;
  const result=runSimulation(ws,{days:1,seed:1,dayLengthMs:120000});
  const view=inspectView(result.state,ws.project);
  assert.equal(view.store.measured,true,'a economia foi medida');
  assert.equal(view.store.note,undefined);
  const board=view.store.warehouse.find(i=>i.item==='madeira');
  assert.equal(board?.name,'Madeira','o item sai com o nome do projeto');
  assert.equal(board?.count,5);
  assert.equal(view.store.warehouse.find(i=>i.item==='pedra')?.name,'pedra',
    'item sem nome no projeto mostra o id, sem inventar');
  assert.equal(view.store.coins[0].name,'Moedas','a moeda sai com o nome do projeto');
  const text=inspectText(view);
  assert.match(text,/Armazém \(2 tipo\(s\)\): Madeira 5, pedra 2/);
  assert.match(text,/Mochila da vila \(8 espaço\(s\)\): /);
  assert.match(text,/Carteira da vila: Moedas /);
});

test('E3: a comparação de estados aponta o caminho de cada diferença',()=>{
  const a={day:1,economy:{store:{money:{coins:0}}},residents:[{id:'a',x:1},{id:'b',x:2}]};
  const b={day:1,economy:{store:{money:{coins:5}}},residents:[{id:'a',x:1},{id:'b',x:4}]};
  const diff=diffStates(a,b);
  assert.equal(diff.changed,true);
  assert.equal(diff.count,2,'duas diferenças, contadas ao todo');
  assert.deepEqual(diff.entries.map(e=>e.path).sort(),
    ['economy.store.money.coins','residents[1].x'],'cada uma com o seu caminho');
  assert.equal(diff.entries.find(e=>e.path==='economy.store.money.coins')?.to,'5');
  const same=diffStates(a,structuredClone(a));
  assert.equal(same.changed,false,'estado igual não tem diferença');
  assert.equal(same.count,0);
  const ignored=diffStates(a,b,{ignore:['economy.store.money']});
  assert.equal(ignored.count,1,'o que está na lista de ignorar fica fora');
  const bounded=diffStates(a,b,{maxEntries:1});
  assert.equal(bounded.entries.length,1,'a lista é limitada');
  assert.equal(bounded.count,2,'mas a contagem continua dizendo quantas são');
  const grown=diffStates({list:[1]},{list:[1,2]});
  assert.equal(grown.changed,true,'lista que cresce também conta');
});

test('E3: o lote compara cada cenário com a base e reconhece o mundo repetido',()=>{
  const w=workspace();
  const batch=runBatch(w,[
    {name:'base',days:2,seed:1,dayLengthMs:120000},
    {name:'repetido',days:2,seed:1,dayLengthMs:120000},
    {name:'mais dias',days:4,seed:1,dayLengthMs:120000}]);
  assert.equal(batch.baseline,'base');
  assert.equal(batch.rows.length,3);
  assert.equal(batch.rows[0].diff,null,'a base não é comparada com ninguém');
  assert.equal(batch.rows[1].diff?.changed,false,'o repetido não mudou nada');
  assert.equal(batch.rows[1].identicalTo,'base','e é reconhecido como o mesmo mundo');
  const longer=batch.rows[2].diff;
  assert.equal(longer?.changed,true,'mais dias mudam o mundo');
  assert.ok((longer?.count??0)>0);
  assert.ok(longer?.entries.some(e=>e.path==='climate.day'),'e a diferença diz onde mudou');
  assert.ok(!longer?.entries.some(e=>e.path.startsWith('progression.metrics')),
    'as medições de ritmo não entram na comparação');
});

test('E3: a linha de comando lê o mundo e o lote, e recusa entrada errada',()=>{
  const one=run(['--days','2','--seed','1','--day-ms','120000']);
  assert.equal(one.exit,0);
  assert.match(one.text,/Inspeção sem tela/);
  assert.match(one.text,/Gente \(3\)/);
  assert.match(one.text,/hash /);
  const json=run(['--days','1','--seed','1','--day-ms','120000','--json']);
  assert.equal(json.exit,0);
  const parsed=JSON.parse(json.text) as {view:{totals:{people:number}},hash:string};
  assert.equal(parsed.view.totals.people,3);
  assert.match(parsed.hash,/^[a-z0-9]+\.[a-z0-9]+$/);
  const batch=run(['--batch','examples/sim/lote.json','--day-ms','120000']);
  assert.equal(batch.exit,0);
  assert.match(batch.text,/Cenários em lote/);
  assert.match(batch.text,/igual à base/);
  assert.match(batch.text,/diferença\(s\) contra a base/);
  assert.equal(run(['--days','2','--template','nao-existe']).exit,1,'modelo desconhecido é recusado');
  assert.equal(run(['--batch','nao-existe.json']).exit,1,'lote que não existe é recusado');
});
