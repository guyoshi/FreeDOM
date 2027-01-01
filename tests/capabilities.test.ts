import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {capabilityCatalogue,capabilitiesOfDomain,findCapabilities,plainIntent,type Capability} from '../packages/core/capabilities.ts';
import {actionCatalogue} from '../packages/core/events.ts';
import {moduleCatalogue} from '../packages/core/modules.ts';
import {run} from '../tools/capabilities.ts';

const all=capabilityCatalogue();
const actionIds=new Set(actionCatalogue().map(a=>a.id));
const moduleIds=new Set(moduleCatalogue().map(m=>m.id));

test('catálogo: ids únicos, resumo e intenções em toda capacidade',()=>{
  assert.ok(all.length>=20,`catálogo pequeno demais (${all.length})`);
  const ids=all.map(c=>c.id);
  assert.equal(new Set(ids).size,ids.length,'id repetido no catálogo');
  for(const c of all){
    assert.ok(c.summary.length>10,`${c.id} sem resumo`);
    assert.ok(c.intents.length>0,`${c.id} sem intenção`);
    assert.equal(plainIntent(c.id),c.id,'id precisa ser minúsculo e sem acento');
  }
  for(const d of ['fundacao','gameplay','mundo','apresentacao'] as const)
    assert.ok(capabilitiesOfDomain(d,all).length>0,`domínio ${d} vazio`);
});

test('estado honesto: pronta exige código e teste; por fazer não promete arquivo',()=>{
  for(const c of all){
    if(c.state==='integrated'){
      assert.ok(c.files.length>0,`${c.id} marcada pronta sem arquivo`);
      assert.ok(c.tests.length>0,`${c.id} marcada pronta sem teste`);
    }
    if(c.state==='planned'){
      assert.deepEqual(c.files,[]);
      assert.deepEqual(c.tests,[]);
      assert.ok(c.note,`${c.id} planejada precisa dizer o que falta`);
    }
  }
});

test('tudo o que o catálogo cita existe de verdade (arquivo, teste, doc, ação, módulo, dependência)',()=>{
  const missing:string[]=[];
  for(const c of all){
    for(const f of [...c.files,...c.tests,...(c.doc?[c.doc]:[])])if(!existsSync(f))missing.push(`${c.id}: ${f}`);
    for(const a of c.actions??[])if(!actionIds.has(a))missing.push(`${c.id}: ação "${a}"`);
    for(const m of c.modules??[])if(!moduleIds.has(m))missing.push(`${c.id}: módulo "${m}"`);
    for(const d of c.dependsOn??[])if(!all.some(x=>x.id===d))missing.push(`${c.id}: depende de "${d}"`);
  }
  assert.deepEqual(missing,[],'o catálogo não pode citar arquivo, ação ou dependência que não existe');
});

test('consulta por intenção: ignora acento e maiúscula',()=>{
  assert.ok(findCapabilities('camera',all).some(c=>c.id==='camera'));
  assert.ok(findCapabilities('CÂMERA',all).some(c=>c.id==='camera'),'acento e maiúscula não podem esconder a capacidade');
  assert.ok(findCapabilities('colidir',all).some(c=>c.id==='collision'));
  assert.ok(findCapabilities('salvar partida',all).some(c=>c.id==='save'));
  assert.ok(findCapabilities('combate',all).some(c=>c.id==='combat'&&c.state==='planned'),'o que falta também é encontrado');
  assert.ok(findCapabilities('luz',all).some(c=>c.id==='lighting'));
  assert.deepEqual(findCapabilities('nao-existe-isso',all),[]);
  assert.equal(findCapabilities('',all).length,all.length,'consulta vazia devolve tudo');
});

test('consulta por intenção: pronta vem antes de parcial e de planejada',()=>{
  const base=all[0];
  const fake:Capability[]=[
    {...base,id:'zz',state:'planned',intents:['teste-ranking']},
    {...base,id:'mm',state:'partial',intents:['teste-ranking']},
    {...base,id:'aa',state:'integrated',intents:['teste-ranking']},
  ];
  assert.deepEqual(findCapabilities('teste-ranking',fake).map(c=>c.id),['aa','mm','zz']);
});

test('CLI: lista, filtra e mostra o detalhe',()=>{
  const list=run([]);
  assert.equal(list.exit,0);
  assert.match(list.text,/capacidades ·/);
  const json=JSON.parse(run(['--json']).text) as {ok:boolean;total:number;capabilities:Capability[]};
  assert.equal(json.ok,true);
  assert.equal(json.total,all.length);
  assert.equal(json.capabilities.length,all.length);
  const mundo=JSON.parse(run(['--domain','mundo','--json']).text) as {capabilities:Capability[]};
  assert.ok(mundo.capabilities.length>0);
  assert.ok(mundo.capabilities.every(c=>c.domain==='mundo'));
  const falta=JSON.parse(run(['--state','planned','--json']).text) as {capabilities:Capability[]};
  assert.ok(falta.capabilities.length>0);
  assert.ok(falta.capabilities.every(c=>c.state==='planned'));
  const show=JSON.parse(run(['show','economy','--json']).text) as {capability:Capability};
  assert.equal(show.capability.id,'economy');
  assert.ok(show.capability.files.includes('packages/core/market.ts'));
  const find=JSON.parse(run(['find','salvar','--json']).text) as {query:string;capabilities:Capability[]};
  assert.equal(find.query,'salvar');
  assert.ok(find.capabilities.some(c=>c.id==='save'));
});

test('CLI: uso errado e id inexistente saem com código próprio',()=>{
  assert.equal(run(['find']).exit,2);
  assert.equal(run(['show']).exit,2);
  assert.equal(run(['inventado']).exit,2);
  assert.equal(run(['show','nao-existe']).exit,3);
  const sem=run(['find','zzzz-nao-existe','--json']);
  assert.equal(sem.exit,3);
  assert.equal((JSON.parse(sem.text) as {ok:boolean}).ok,false);
  assert.match(run(['--help']).text,/find <intenção>/);
});
