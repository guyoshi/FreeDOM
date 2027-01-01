/** A CLI da cena de teste (`freedom scene …`): plano sem gravar, montagem numa pasta temporária,
 *  lista, descarte e recusa explicada. Nada aqui abre navegador. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {run} from '../tools/freedom.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
const demo=join(ROOT,'examples','demo','demo.freedom.json');
const hash=(file:string)=>createHash('sha256').update(readFileSync(file,'utf8')).digest('hex').slice(0,16);
const work=join(ROOT,'.local','test-scenes');
const put=(name:string,body:unknown)=>{
  mkdirSync(work,{recursive:true});
  const file=join(work,name);writeFileSync(file,JSON.stringify(body,null,2),'utf8');return file;
};
const scene=(id:string)=>({schemaVersion:1,id,title:'Pedaço da demo',
  map:{id:'cena-'+id,width:8,height:6,ground:'ts-base-0'},
  people:[{id:'vizinho',name:'Vizinho',x:2,y:2}],sim:{seed:3,steps:15}});

test('scene ops diz o que a cena sabe montar, com o pedido em português',async()=>{
  const r=await run(['scene','ops','--json']),data=r.data as {ops:{intent:string;at:string}[]};
  assert.equal(r.exit,0);
  assert.ok(data.ops.length>=8);
  assert.ok(data.ops.every(o=>o.intent.length>5&&o.at.length>1));
});

test('scene plan não grava nada e prova que o projeto de origem ficou igual',async()=>{
  const id='plano-'+Date.now().toString(36);
  const file=put(id+'.scene.json',scene(id)),before=hash(demo);
  const r=await run(['scene','plan','--project',demo,'--scene',file,'--json']);
  const data=r.data as {report:{changes:string[];counts:{people:number}};sourceUntouched:boolean};
  assert.equal(r.exit,0);
  assert.equal(data.sourceUntouched,true);
  assert.equal(data.report.counts.people,1);
  assert.equal(hash(demo),before,'o projeto de origem não muda');
  assert.equal(existsSync(join(ROOT,'.local','scene-tests',id)),false,'o plano não monta pasta');
  rmSync(file,{force:true});
});

test('scene build grava o projeto de teste, a lista mostra e o descarte apaga',async()=>{
  const id='monta-'+Date.now().toString(36);
  const file=put(id+'.scene.json',scene(id)),before=hash(demo);
  const built=await run(['scene','build','--project',demo,'--scene',file,'--json']);
  const data=built.data as {sceneId:string;dir:string;file:string;sourceUntouched:boolean};
  assert.equal(built.exit,0);
  assert.equal(data.sceneId,id);
  assert.equal(data.sourceUntouched,true);
  const projeto=JSON.parse(readFileSync(join(ROOT,data.file),'utf8'));
  assert.doesNotThrow(()=>validateWorkspace(projeto),'o projeto de teste passa no validador');
  assert.equal(projeto.project.scene.id,'cena-'+id);
  const listed=await run(['scene','list','--json']);
  assert.ok((listed.data as {scenes:{id:string;exists:boolean}[]}).scenes.some(s=>s.id===id&&s.exists));
  const gone=await run(['scene','discard',id,'--json']);
  assert.equal((gone.data as {removed:boolean}).removed,true);
  assert.equal(existsSync(data.dir),false);
  assert.equal(hash(demo),before);
  rmSync(file,{force:true});
});

test('pedido impossível é recusado com o motivo, sem montar cena quebrada',async()=>{
  const id='ruim-'+Date.now().toString(36);
  const file=put(id+'.scene.json',{...scene(id),buildings:[{id:'casa',building:'nao-existe',x:1,y:1}]});
  const r=await run(['scene','build','--project',demo,'--scene',file,'--json']);
  assert.notEqual(r.exit,0);
  assert.match((r.data as {error:{message:string}}).error.message,/Construção desconhecida/);
  assert.equal(existsSync(join(ROOT,'.local','scene-tests',id)),false);
  rmSync(file,{force:true});
});

test('scene sem --project ou --scene explica o uso, em vez de estourar',async()=>{
  const r=await run(['scene','plan','--json']);
  assert.equal(r.exit,2);
  assert.equal((r.data as {error:{code:string}}).error.code,'USAGE');
});
