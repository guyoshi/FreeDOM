/** Lote E, item E4: custo por módulo — peso das bibliotecas e turno do núcleo com o módulo
 *  ligado e desligado. Gate: tamanho de build e custo por turno medidos antes/depois. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {measureTickMs,moduleCosts,selectionOf} from '../packages/core/module-cost.ts';
import {moduleCatalogue} from '../packages/core/modules.ts';
import {run} from '../tools/cost.ts';

const workspace=()=>newGame('farm','Custo',24,16);

test('E4: o turno do núcleo é medido, com ruído declarado',()=>{
  const measured=measureTickMs(workspace(),{ticks:40,repeats:2});
  assert.ok(measured.median>0,'a medição devolve um tempo por turno de verdade');
  assert.ok(measured.min<=measured.median&&measured.median<=measured.max,'mínimo, mediana e máximo em ordem');
  assert.throws(()=>measureTickMs({project:workspace().project},{ticks:10}),/regras do projeto/,
    'sem as regras não há o que medir');
  assert.throws(()=>measureTickMs(workspace(),{ticks:0}),/Turnos inválidos/);
});

test('E4: cada módulo sai com peso, ligado/desligado e o turno antes/depois',()=>{
  const report=moduleCosts(workspace(),{ticks:40,repeats:1,only:['phaser','sprites','audio','core'],
    measure:['audio'],
    packageBytes:(name)=>name==='phaser'?{raw:1000,gz:200}:name==='zod'?{raw:50,gz:10}:null});
  assert.equal(report.modules.length,4,'só os módulos pedidos');
  const phaser=report.modules.find(m=>m.id==='phaser');
  assert.equal(phaser?.required,true,'phaser é obrigatório');
  assert.equal(phaser?.on,true);
  assert.deepEqual(phaser?.bytes,{raw:1000,gz:200},'o pacote do módulo é medido uma vez');
  const sprites=report.modules.find(m=>m.id==='sprites');
  assert.equal(sprites?.bytes,null,'quem divide o pacote não conta duas vezes');
  assert.deepEqual(sprites?.sharedWith,['phaser'],'e diz com quem divide');
  const audio=report.modules.find(m=>m.id==='audio');
  assert.ok(audio?.msPerTick!==null,'o módulo pedido foi cronometrado desligado');
  assert.equal(typeof audio?.deltaMs,'number');
  assert.ok(audio?.noiseMs!==null&&(audio?.noiseMs??0)>0,'o ruído da medição vem dito');
  assert.equal(typeof audio?.withinNoise,'boolean');
  const notTimed=report.modules.find(m=>m.id==='core');
  assert.equal(notTimed?.msPerTick,null,'quem não foi pedido não finge número');
  assert.match(notTimed?.note??'',/não cronometrado/);
  assert.ok(report.notes.some(n=>/renderizador/.test(n)),'o relatório diz por que o turno não muda');
  assert.ok(report.msPerTick>0&&report.ticks===40);
});

test('E4: a seleção de módulos do projeto é respeitada',()=>{
  const w=workspace();
  const selection=selectionOf(w);
  assert.equal(selection.profile,'2d');
  assert.ok(selection.enabled.includes('phaser'),'sem seleção própria vale a padrão do perfil 2d');
  const custom=selectionOf({modules:{profile:'2d',enabled:['phaser','zod','audio'],requested:['physics']}});
  assert.deepEqual(custom.enabled,['phaser','zod','audio'],'a seleção do arquivo manda');
  const report=moduleCosts(w,{ticks:20,repeats:1,only:['physics','audio'],measure:[]});
  assert.equal(report.modules.find(m=>m.id==='physics')?.on,false,'módulo fora da seleção sai desligado');
  assert.ok(moduleCatalogue().length>=20,'o catálogo é o mesmo que o comando lê');
  assert.equal(selectionOf(w).enabled.length,selection.enabled.length,'seleção estável');
});

test('E4: a linha de comando mostra o custo por módulo e recusa entrada errada',()=>{
  const text=run(['--ticks','30','--repeats','1','--measure','audio']);
  assert.equal(text.exit,0);
  assert.match(text.text,/Custo por módulo/);
  assert.match(text.text,/Núcleo: [\d.]+ ms por turno/);
  assert.match(text.text,/Módulos \(\d+\):/);
  assert.match(text.text,/phaser/);
  assert.match(text.text,/nota: os módulos do catálogo ligam o renderizador/);
  const json=run(['--ticks','20','--repeats','1','--measure','audio','--json']);
  assert.equal(json.exit,0);
  const parsed=JSON.parse(json.text) as {modules:{id:string;packages:string[]}[];msPerTick:number};
  assert.ok(parsed.msPerTick>0);
  assert.ok(parsed.modules.some(m=>m.id==='audio'&&m.packages.includes('phaser')));
  assert.equal(run(['--ticks','0']).exit,1,'turnos zerados são recusados');
  assert.equal(run(['--ticks','10','--template','nao-existe']).exit,1,'modelo desconhecido é recusado');
});
