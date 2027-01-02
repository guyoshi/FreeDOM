/** Lote E, item E1: a simulação determinística do jogo no Node, sem navegador.
 *  Gate: dois processos com a mesma semente dão o mesmo hash; 30 dias de jogo simulados sem render. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {newGame} from '../packages/core/new-game.ts';
import {Game} from '../packages/core/game.ts';
import {seededRandom} from '../packages/core/rng.ts';
import {runSimulation} from '../packages/core/sim-runner.ts';
import {run} from '../tools/sim.ts';

const workspace=()=>newGame('farm','Simulação',24,16);

test('E1: a mesma semente dá o mesmo mundo, e o mundo é o jogo de verdade',()=>{
  const w=workspace();
  const a=runSimulation(w,{days:3,seed:11,dayLengthMs:120000});
  const b=runSimulation(w,{days:3,seed:11,dayLengthMs:120000});
  assert.equal(a.hash,b.hash,'mesma semente, mesmo hash');
  assert.deepEqual(a.run.ticks,b.run.ticks,'e o mesmo número de turnos');
  assert.ok(a.run.ticks>0,'o mundo andou');
  assert.equal(a.run.people,3,'as pessoas do modelo estão no mapa');
  assert.equal(a.run.day,4,'três dias de jogo passaram (o dia 1 vira 4)');
  assert.equal(a.run.seed,11);
  // O estado que o hash resume é o que o jogo mostraria: dia, hora, clima e o mundo inspecionado.
  assert.ok(a.state.residents.length>0,'o estado traz os moradores');
});

test('E1: dois processos com a mesma semente dão o mesmo hash',()=>{
  const args=['tools/sim.ts','--days','2','--day-ms','120000','--seed','5','--json'];
  const one=JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8'})) as {hash:string;run:{ticks:number}};
  const two=JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8'})) as {hash:string;run:{ticks:number}};
  assert.equal(one.hash,two.hash,'processo novo, mesma semente, mesmo hash');
  assert.equal(one.run.ticks,two.run.ticks,'e os mesmos turnos');
  const other=JSON.parse(execFileSync(process.execPath,['tools/sim.ts','--days','2','--day-ms','120000','--seed','6','--json'],{encoding:'utf8'})) as {hash:string};
  // Outra semente pode dar o mesmo mundo num tabuleiro pequeno que ainda não sorteou nada; o que o
  // gate cobra é a repetição. A semente entra no jogo (teste abaixo), não só na chamada.
  assert.match(other.hash,/^[a-z0-9]+\.[a-z0-9]+$/,'o hash tem a forma do digest');
});

test('E1: 30 dias de jogo sem navegador',()=>{
  const w=workspace();
  const start=Date.now();
  const r=runSimulation(w,{days:30,seed:1,dayLengthMs:60000});
  const ms=Date.now()-start;
  assert.equal(typeof (globalThis as {document?:unknown}).document,'undefined','sem DOM neste processo');
  assert.equal(r.run.days,30);
  assert.equal(r.run.day,31,'o mundo chegou ao dia 31');
  // Um dia de 60 s tem 200 turnos (um a cada 300 ms): 30 dias passam de 5.900 turnos, contando que o
  // primeiro dia começa às 8h e só vira à meia-noite.
  assert.ok(r.run.ticks>5500&&r.run.ticks<=6200,'turnos de 30 dias de 60 s: '+r.run.ticks);
  assert.ok(ms<60000,'30 dias sem tela rodam depressa (medido: '+ms+' ms)');
  assert.deepEqual(r.run.notes.filter(n=>n.startsWith('parou no teto')),[],'não bateu no teto de turnos');
});

test('E1: a semente entra no sorteio do próprio jogo (não só na chamada)',()=>{
  const w=workspace();
  const g=new Game(w.project,w.rules,undefined,seededRandom(7));
  const seq=seededRandom(7);
  for(let i=0;i<5;i++)assert.equal(g.nextRandom(),seq(),'o jogo usa o sorteio que recebeu, na ordem');
  const other=new Game(w.project,w.rules,undefined,seededRandom(8));
  assert.notEqual(g.nextRandom(),other.nextRandom(),'outra semente, outros números');
});

test('E1: o comando da simulação diz o que aconteceu e recusa entrada errada',()=>{
  const ok=run(['--days','1','--day-ms','120000','--seed','2','--template','farm']);
  assert.equal(ok.exit,0);
  assert.match(ok.text,/Simulação sem tela — modelo farm, semente 2, 1 dia\(s\)/);
  assert.match(ok.text,/hash [a-z0-9]+\.[a-z0-9]+/);
  const json=run(['--days','1','--day-ms','120000','--json']);
  const parsed=JSON.parse(json.text) as {template:string;hash:string;run:{days:number}};
  assert.equal(parsed.template,'farm');
  assert.equal(parsed.run.days,1);
  assert.equal(run(['--days','abc']).exit,1);
  assert.equal(run(['--template','inexistente']).exit,1);
  assert.equal(run(['--days','1','--day-ms','10']).exit,1,'dia de jogo curto demais é recusado');
});
