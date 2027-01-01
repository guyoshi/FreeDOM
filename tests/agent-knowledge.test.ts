import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {buildIndex,contextOf,editBatch,editProject,findSymbols,loadProject,parseBatchOps,queryProject,readSymbol,references,sanitize,undoEdit} from '../tools/agent/knowledge.ts';
import {run} from '../tools/freedom.ts';

function fixture(){
  const root=mkdtempSync(join(tmpdir(),'freedom-knowledge-'));
  mkdirSync(join(root,'packages','core'),{recursive:true});mkdirSync(join(root,'tests'),{recursive:true});mkdirSync(join(root,'docs'),{recursive:true});
  writeFileSync(join(root,'package.json'),JSON.stringify({version:'0.0.0',dependencies:{zod:'1'},devDependencies:{typescript:'1'}}));
  writeFileSync(join(root,'packages','core','fishing.ts'),'/** Pesca genérica. */\nexport class Fisher{ cast(){return 1;} }\nexport const castLine=()=>1;\n');
  writeFileSync(join(root,'tests','fishing.test.ts'),"import {castLine} from '../packages/core/fishing.ts';\ntest('pesca lança a linha',()=>castLine());\n");
  writeFileSync(join(root,'docs','FISHING.md'),'# Pesca\nUse `castLine`.\n');
  writeFileSync(join(root,'packages','core','lixo.tmp'),'export const nao=1;');
  return root;
}
test('índice incremental acha contexto, símbolo, método e referências sem temporários',async()=>{
  const root=fixture();
  try{
    const first=await buildIndex(root);assert.equal(first.reparsed,3);
    const second=await buildIndex(root);assert.equal(second.reused,3);assert.equal(second.reparsed,0);
    writeFileSync(join(root,'docs','FISHING.md'),'# Pesca e rio\nUse `castLine`.\n');
    const third=await buildIndex(root);assert.equal(third.reparsed,1);assert.equal(third.reused,2);
    assert.equal(contextOf(third,'pesca',5).results[0].path,'packages/core/fishing.ts');
    assert.equal(findSymbols(third,'Fisher.cast')[0].kind,'method');
    assert.match(readSymbol(root,third,'castLine')[0].code,/castLine/);
    assert.ok(references(root,third,'castLine').references.some(r=>r.kind==='test'));
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('query omite base64 e listas grandes; edit dry-run/apply/undo valida e detecta concorrência',()=>{
  assert.match(String(sanitize('data:image/png;base64,'+'a'.repeat(100))),/omitido/);
  const root=mkdtempSync(join(tmpdir(),'freedom-edit-'));
  const file=join(root,'demo.freedom.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'}],inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  writeFileSync(file,JSON.stringify(demo));
  try{
    const loaded=loadProject(file);
    assert.equal((queryProject(loaded,'item','tenda').results[0].data as {price:number}).price,10);
    const dry=editProject(file,'item','tenda',[['price',700]]);
    assert.equal(dry.dryRun,true);assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.items[0].price,10);
    assert.throws(()=>editProject(file,'item','tenda',[['price',700]],{apply:true,expectHash:'velho'}),/mudou/);
    const applied=editProject(file,'item','tenda',[['price',700]],{apply:true});
    assert.equal(applied.changes[0].before,10);assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.items[0].price,700);
    undoEdit(file);assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.items[0].price,10);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('CLI expõe context/code/query/edit/test/benchmark no help',async()=>{
  const help=await run(['--help','--json']);const data=help.data as {phases:{ready:string[]}};
  for(const cmd of ['context','code','query','edit','test','benchmark'])assert.ok(data.phases.ready.includes(cmd),cmd);
});
test('edit batch: dry-run não grava, inválida não grava nenhuma, apply grava todas e um undo restaura tudo',()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-batch-'));
  const file=join(root,'demo.freedom.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],
    items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'},{id:'corda',name:'Corda',icon:'c',price:5,category:'other'}],
    inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  writeFileSync(file,JSON.stringify(demo));
  const read=()=>JSON.parse(readFileSync(file,'utf8'));
  try{
    const ops=parseBatchOps([{kind:'item',id:'tenda',set:{price:700}},{collection:'item',id:'corda',set:['price=50']},{kind:'map',id:'main',set:{tileSize:48}}]);
    const dry=editBatch(file,ops);
    assert.equal(dry.dryRun,true);assert.equal(dry.operations.length,3);
    assert.equal(dry.operations[0].changes[0].before,10);assert.equal(dry.operations[0].changes[0].after,700);
    assert.equal(read().project.economy.items[0].price,10,'dry-run do lote não grava');
    assert.throws(()=>editBatch(file,parseBatchOps([{kind:'item',id:'tenda',set:{price:1}},{kind:'item',id:'fantasma',set:{price:2}}]),{apply:true}),
      /operação 2 do lote.*não encontrado: fantasma/);
    assert.equal(read().project.economy.items[0].price,10,'lote com uma inválida não grava nenhuma');
    assert.throws(()=>editBatch(file,parseBatchOps([{kind:'item',id:'tenda',set:{price:1}},{kind:'item',id:'tenda',set:{price:2}}])),/repete o campo price/);
    assert.throws(()=>editBatch(file,ops,{apply:true,expectHash:'velho'}),/mudou/);
    assert.throws(()=>parseBatchOps([{kind:'item',id:'tenda',set:{}}]),/nenhum campo/);
    assert.throws(()=>editBatch(file,Array.from({length:101},(_,i)=>({kind:'item',id:'tenda',assignments:[['campo'+i,1]] as [string,unknown][]}))),/teto de 100/);
    const applied=editBatch(file,ops,{apply:true});
    assert.equal(applied.dryRun,false);
    assert.equal(read().project.economy.items[0].price,700);
    assert.equal(read().project.economy.items[1].price,50);
    assert.equal(read().project.scene.tileSize,48);
    undoEdit(file);
    assert.equal(read().project.economy.items[0].price,10,'um undo restaura o lote inteiro');
    assert.equal(read().project.economy.items[1].price,5);
    assert.equal(read().project.scene.tileSize,32);
    assert.throws(()=>editProject(file,'skill','pesca',[['maxLevel',7]]),/coleção desconhecida: skill/,
      'skill não é dado de projeto (catálogo em código): recusa nomeando as coleções, não "não encontrado"');
  }finally{rmSync(root,{recursive:true,force:true});}
});
