/** D1 — a lógica do editor de eventos em linha de comando: mesmas operações, mesmo validador. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run} from '../tools/events.ts';

const demo='examples/demo/demo.freedom.json';
const copy=()=>{const dir=mkdtempSync(join(tmpdir(),'freedom-events-'));const ws=join(dir,'jogo.freedom.json');copyFileSync(demo,ws);return ws;};
const read=(ws:string)=>JSON.parse(readFileSync(ws,'utf8'));

test('catálogo de comandos: lista filter, detalhe e id desconhecido',()=>{
  const all=run(['actions','--json']);
  assert.equal(all.exit,0);
  const actions=JSON.parse(all.text);
  assert.ok(actions.length>=70,'o catálogo traz todos os comandos de evento');
  assert.match(run(['actions','dialogo']).text,/dialogue\.show/,'filtro sem acento acha Diálogo');
  const one=run(['action','dialogue.show']);
  assert.equal(one.exit,0);
  assert.match(one.text,/Campos:.*text/);
  assert.equal(run(['action','nao.existe']).exit,3,'comando que não existe');
});

test('evento novo: ensaio não grava, --apply grava e valida',()=>{
  const ws=copy();
  const dry=run(['add',ws,'cena']);
  assert.equal(dry.exit,0);
  assert.match(dry.text,/ENSAIO/);
  assert.equal(read(ws).recipes.length,0,'ensaio não grava nada');
  assert.equal(run(['add',ws,'cena','--apply']).exit,0);
  assert.equal(read(ws).recipes.length,1);
  assert.equal(read(ws).recipes[0].id,'cena');
  assert.equal(run(['add',ws,'cena','--apply']).exit,3,'id repetido é recusado');
  assert.equal(run(['add',ws,'Mau Id','--apply']).exit,3,'id inválido é recusado');
});

test('passos: acrescentar, mover, remover e conferir',()=>{
  const ws=copy();
  run(['add',ws,'cena','--apply']);
  assert.equal(run(['step','add',ws,'cena','dialogue.show','--apply']).exit,0);
  assert.equal(run(['step','add',ws,'cena','toast.show','--apply']).exit,0);
  const actions=()=>read(ws).recipes[0].steps.map((s:{action:string})=>s.action);
  assert.deepEqual(actions(),['dialogue.show','toast.show']);
  assert.equal(run(['step','move',ws,'cena','1','0','--apply']).exit,0);
  assert.deepEqual(actions(),['toast.show','dialogue.show']);
  assert.equal(JSON.parse(run(['show',ws,'cena','--json']).text).steps.length,2);
  assert.equal(run(['check',ws]).exit,0);
  assert.equal(run(['step','remove',ws,'cena','0','--apply']).exit,0);
  assert.deepEqual(actions(),['dialogue.show']);
  assert.equal(run(['step','remove',ws,'cena','9','--apply']).exit,3,'posição fora do evento');
  assert.equal(run(['step','add',ws,'cena','nao.existe','--apply']).exit,3,'comando fora do catálogo');
});

test('ligar, renomear (leva a ligação) e apagar (desfaz a ligação)',()=>{
  const ws=copy();
  run(['add',ws,'cena','--apply']);
  assert.equal(run(['link',ws,'vizinho','cena','--apply']).exit,0);
  assert.equal(read(ws).project.scene.entities.find((e:{id:string})=>e.id==='vizinho').eventId,'cena');
  assert.match(run(['list',ws]).text,/ligado a pessoa vizinho/);
  assert.equal(run(['rename',ws,'cena','conversa','--apply']).exit,0);
  assert.equal(read(ws).recipes[0].id,'conversa');
  assert.equal(read(ws).project.scene.entities.find((e:{id:string})=>e.id==='vizinho').eventId,'conversa','a ligação acompanha o novo nome');
  assert.equal(run(['remove',ws,'conversa','--apply']).exit,0);
  assert.equal(read(ws).recipes.length,0);
  assert.equal(read(ws).project.scene.entities.find((e:{id:string})=>e.id==='vizinho').eventId,undefined,'a ligação é desfeita');
  assert.equal(run(['link',ws,'ninguem','x','--apply']).exit,3,'alvo que não existe');
});

test('check acusa o evento com problema e não grava nada',()=>{
  const ws=copy();
  const w=read(ws);
  w.recipes.push({id:'quebrado',steps:[{action:'nao.existe'}]});
  writeFileSync(ws,JSON.stringify(w));
  const res=run(['check',ws,'--json']);
  assert.equal(res.exit,1);
  const data=JSON.parse(res.text);
  assert.equal(data.ok,false);
  assert.match(data.problems[0],/quebrado/);
  assert.equal(run(['check']).exit,2,'sem workspace é uso errado');
});
