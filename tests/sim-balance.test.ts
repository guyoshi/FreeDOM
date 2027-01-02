/** Lote E, item E2: o simulador de balanceamento em cima da simulação sem tela.
 *  Gate: tempo até desbloqueio, fluxo de moedas e gargalo, repetível pela semente. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../packages/core/new-game.ts';
import {runSimulation} from '../packages/core/sim-runner.ts';
import {runBalance,summarizeCoins} from '../packages/core/sim-balance.ts';
import {run} from '../tools/balance.ts';

const workspace=()=>newGame('farm','Balanceamento',24,16);

/** O mesmo modelo de sempre, com marcos de história feitos à mão para o teste. */
const withMilestones=(list:unknown[])=>{
  const w=workspace();
  return {project:{...w.project,settings:{...w.project.settings,milestones:{list}}},rules:w.rules} as typeof w;
};

test('E2: mesma semente, mesmo relatório — e o mundo é o mesmo da simulação',()=>{
  const w=workspace();
  const a=runBalance(w,{days:3,seed:7,dayLengthMs:120000});
  const b=runBalance(w,{days:3,seed:7,dayLengthMs:120000});
  assert.deepEqual({...a,ms:0},{...b,ms:0},'relatório repetido com a mesma semente');
  assert.equal(a.hash,runSimulation(w,{days:3,seed:7,dayLengthMs:120000}).hash,'o balanceamento lê o mesmo mundo');
  assert.equal(a.coins.measured,false,'modelo sem economia: as moedas não são medidas');
  assert.ok(a.coins.note,'e o relatório diz por que não há moedas');
  assert.ok(a.coins.perDay.length>=3,'há uma amostra por dia de jogo');
  assert.ok(['calendario','material','moedas','seca','nada'].includes(a.bottleneck.kind),'gargalo é um dos tipos sabidos');
  assert.match(a.reading,/gargalo:/,'a leitura junta o período numa frase');
});

test('E2: tempo até desbloqueio sai com dia e minuto de jogo',()=>{
  const ws=withMilestones([{name:'Primeira gente',required:[{label:'Gente na ilha',kind:'residents',count:1}]}]);
  const r=runBalance(ws,{days:2,seed:3,dayLengthMs:120000});
  const marco=r.unlocks.find(u=>u.kind==='marco'&&u.id==='1');
  assert.ok(marco,'o marco 1 foi alcançado e está na lista de destraves');
  assert.equal(marco.label,'Primeira gente','e traz o nome que o jogo mostra');
  assert.equal(marco.day,1,'alcançado no primeiro dia');
  assert.ok(marco.minutes>=0,'com o minuto de jogo ativo em que aconteceu');
  assert.equal(r.milestones[0].reachedDay,1,'a linha do marco conta o mesmo dia');
  assert.equal(r.unlocks[0].kind,'marco','e a lista está em ordem de tempo');
  assert.ok(r.reading.includes('1 marco(s)'),'a leitura conta os marcos do período');
});

test('E2: o marco que só espera o calendário vira o gargalo',()=>{
  const ws=withMilestones([{name:'Acampamento'},
    {name:'Festa da vila',day:9,required:[{label:'Gente na ilha',kind:'residents',count:1}]}]);
  const r=runBalance(ws,{days:2,seed:3,dayLengthMs:120000});
  assert.equal(r.bottleneck.kind,'calendario','o calendário segurou o marco');
  assert.equal(r.bottleneck.milestone,2,'o marco 2 é o que espera');
  assert.ok(r.milestones.find(m=>m.n===2)?.waitingOnCalendar,'o próprio jogo marca que só falta o dia');
  assert.ok(r.flags.some(f=>f.kind==='waiting-on-calendar'),'e o aviso do jogo aparece no relatório');
  assert.ok(r.bottleneck.detail.includes('calendário'),'o motivo vem escrito em palavras');
});

test('E2: o fluxo de moedas é lido dia a dia',()=>{
  const flow=summarizeCoins([{day:1,coins:0},{day:2,coins:12},{day:3,coins:12},{day:4,coins:30}]);
  assert.equal(flow.measured,true);
  assert.equal(flow.start,0);assert.equal(flow.end,30);assert.equal(flow.net,30);
  assert.equal(flow.earnDays,2,'dois dias com entrada de moeda');
  assert.deepEqual(flow.bestDay,{day:4,delta:18},'o melhor dia é o que mais rendeu');
  assert.equal(flow.firstCoinDay,2,'e a primeira moeda tem dia marcado');
  assert.deepEqual(flow.perDay.map(d=>d.delta),[null,12,0,18],'cada dia traz a diferença desde o anterior');
  const none=summarizeCoins([{day:1,coins:null},{day:2,coins:null}]);
  assert.equal(none.measured,false,'sem economia não há fluxo a medir');
  assert.equal(none.net,null);
  assert.ok(none.note);
});

test('E2: a linha de comando mostra o relatório e recusa entrada errada',()=>{
  const ok=run(['--days','2','--seed','1','--day-ms','120000']);
  assert.equal(ok.exit,0);
  assert.match(ok.text,/Balanceamento/);
  assert.match(ok.text,/Tempo até desbloqueio/);
  assert.match(ok.text,/Gargalo: /);
  assert.match(ok.text,/hash /);
  const json=run(['--days','2','--seed','4','--day-ms','120000','--json']);
  assert.equal(json.exit,0);
  const parsed=JSON.parse(json.text) as {reports:{seed:number}[],source:string};
  assert.equal(parsed.reports[0].seed,4);
  assert.equal(parsed.source,'farm');
  const two=run(['--days','1','--seeds','1,2','--day-ms','120000']);
  assert.match(two.text,/semente 1/);assert.match(two.text,/semente 2/);
  assert.equal(run(['--days','2','--template','nao-existe']).exit,1,'modelo desconhecido é recusado');
  assert.equal(run(['--days','-3']).exit,1,'dias negativos são recusados');
  assert.equal(run(['--days','2','--seeds','1,x']).exit,1,'semente inválida é recusada');
});
