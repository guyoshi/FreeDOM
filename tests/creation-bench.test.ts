/** Lote F, item F3: benchmark de criação. Gate: tarefas originais e repetíveis, cada uma com a
 *  sua medida (tempo, tamanho, código novo, reuso, erros e se fecha). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {benchLines,creationTasks,runCreationBench} from '../packages/core/creation-bench.ts';
import {PROTOTYPE_REQUEST_EN,PROTOTYPE_REQUEST_PT,prototypeFromPrompt} from '../packages/core/prompt-game.ts';
import {run} from '../tools/bench.ts';

test('F3: nove tarefas originais, cada uma medida por tarefa e todas fechando',()=>{
  const bench=runCreationBench({repeat:2});
  const ids=bench.results.map(r=>r.id);
  assert.equal(new Set(ids).size,ids.length,'nenhuma tarefa repetida');
  assert.equal(ids.length,9,'a bateria é conhecida: nove tarefas');
  for(const id of ['pedido-pt','pedido-en','ficha-jogo','molde-colonia','molde-aventura','ajuste-dado',
    'simular-sete-dias','conferir-telas','auditar-assets'])
    assert.ok(ids.includes(id),`a tarefa ${id} está na bateria`);
  for(const r of bench.results){
    assert.equal(r.ok,true,`${r.id} fecha: ${r.note??''}`);
    assert.equal(r.errors,0,`${r.id} sem erro`);
    assert.ok(r.reuse.length>0,`${r.id} diz o que reaproveitou`);
    assert.ok(r.outputBytes>0,`${r.id} tem saída`);
    assert.ok(r.ms>=0,`${r.id} tem tempo medido`);
    assert.equal(r.newCode,0,`${r.id} não escreve código novo`);
    assert.equal(r.stable,true,`${r.id} é repetível`);
    assert.notEqual(r.hash,'',`${r.id} tem impressão digital`);
  }
  assert.equal(bench.totals.tasks,9);
  assert.equal(bench.totals.ok,9);
  assert.equal(bench.repeat,2,'a mediana diz de quantas rodadas veio');
  assert.match(bench.measuredAt,/^\d{4}-\d\d-\d\dT/);
});

test('F3: a mesma tarefa repetida dá o mesmo número fora o tempo',()=>{
  const a=runCreationBench({repeat:2,ids:['pedido-pt','ajuste-dado','simular-sete-dias']});
  const b=runCreationBench({repeat:2,ids:['pedido-pt','ajuste-dado','simular-sete-dias']});
  assert.deepEqual(b.results.map(r=>r.hash),a.results.map(r=>r.hash),'os hashes não mudam entre rodadas');
  assert.deepEqual(b.results.map(r=>r.outputBytes),a.results.map(r=>r.outputBytes),'nem o tamanho da saída');
  assert.equal(a.results.find(r=>r.id==='simular-sete-dias')?.stable,true,
    'a simulação não deixa o tempo de parede entrar no resultado');
});

test('F3: o pedido em português e o em inglês são o mesmo jogo',()=>{
  const pt=prototypeFromPrompt(PROTOTYPE_REQUEST_PT),en=prototypeFromPrompt(PROTOTYPE_REQUEST_EN);
  assert.deepEqual(en.summary.things,pt.summary.things);
  assert.deepEqual(en.summary.items,pt.summary.items);
  const bench=runCreationBench({repeat:2,ids:['pedido-pt','pedido-en']});
  const a=bench.results[0],b=bench.results[1];
  assert.deepEqual(b.reuse,a.reuse,'as duas tarefas reaproveitam as mesmas peças');
  assert.ok(Math.abs(a.outputBytes-b.outputBytes)<100,'e fabricam praticamente o mesmo tamanho de jogo');
});

test('F3: o comando filtra, grava a medição e não deixa gravar por cima',()=>{
  const one=run(['--task','molde-colonia','--repeat','2','--json']);
  assert.equal(one.exit,0,one.text);
  const parsed=JSON.parse(one.text) as {results:{id:string}[];repeat:number};
  assert.equal(parsed.results.length,1,'--task escolhe uma tarefa só');
  assert.equal(parsed.results[0].id,'molde-colonia');
  assert.equal(parsed.repeat,2);
  const dir=mkdtempSync(join(tmpdir(),'freedom-bench-'));
  const file=join(dir,'medicao.json');
  const first=run(['--task','auditar-assets','--repeat','2','--out',file]);
  assert.equal(first.exit,0,first.text);
  assert.ok(existsSync(file),'a medição foi gravada');
  assert.match(first.text,/código novo 0/);
  const saved=JSON.parse(readFileSync(file,'utf8')) as {totals:{tasks:number}};
  assert.equal(saved.totals.tasks,1);
  const again=run(['--task','auditar-assets','--repeat','2','--out',file]);
  assert.equal(again.exit,2,'medição gravada não se sobrescreve');
  assert.match(again.text,/Não deu para gravar/);
});

test('F3: uso errado é recusado com o motivo',()=>{
  assert.equal(run(['--task','nao-existe']).exit,2);
  assert.match(run(['--task','nao-existe']).text,/Tarefa desconhecida/);
  assert.equal(run(['--repeat','abc']).exit,2);
  assert.equal(run(['--repeat']).exit,2);
  assert.equal(run(['--out']).exit,2);
  const lines=benchLines(runCreationBench({repeat:2,ids:['molde-aventura']}));
  assert.match(lines.join('\n'),/código novo 0 linha/);
  assert.equal(creationTasks().length,9);
});
