/** Lote F, item F2: o guia curto (`llms.txt`) para uma IA externa. Gate: um agente que só tem o
 *  guia abre o projeto, consulta uma capacidade, testa e chega ao build — e o guia não pode
 *  mentir: todo comando e todo caminho que ele cita existem de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const read=(path:string)=>readFileSync(path,'utf8');
const guide=()=>read('llms.txt');
const pkg=()=>JSON.parse(read('package.json')) as {scripts:Record<string,string>};

/** Os comandos em crase da seção do primeiro dia, na ordem em que o guia os ensina. */
function firstDay(text:string):string[]{
  const section=text.split(/^## /m).find(s=>s.startsWith('Primeiro dia'));
  assert.ok(section,'o guia tem a seção "Primeiro dia"');
  return [...section.matchAll(/`([^`]+)`/g)].map(m=>m[1]).filter(c=>/^(npm|node|npx) /.test(c));
}

test('F2: o guia é curto e cabe em dois minutos de leitura',()=>{
  const text=guide();
  const lines=text.split('\n').length;
  assert.ok(lines<=90,`o guia tem ${lines} linhas (teto 90)`);
  assert.ok(Buffer.byteLength(text)<=6000,`o guia tem ${Buffer.byteLength(text)} bytes (teto 6 000)`);
  for(const topic of ['O que é','Três regras','O laço de trabalho','Primeiro dia','Fabricar um jogo','Onde mora cada verdade'])
    assert.ok(text.includes(topic),`o guia fala de "${topic}"`);
});

test('F2: todo comando e todo caminho citados no guia existem de verdade',()=>{
  const text=guide(),scripts=pkg().scripts;
  const runs=[...text.matchAll(/npm run ([A-Za-z0-9:_-]+)/g)].map(m=>m[1]);
  assert.ok(runs.length>=15,'o guia cita os comandos de verdade');
  const missingScripts=[...new Set(runs)].filter(name=>!(name in scripts));
  assert.deepEqual(missingScripts,[],'todo `npm run` citado existe no package.json');
  const scriptsUsed=[...text.matchAll(/node (tools\/[A-Za-z0-9_./-]+\.(?:ts|mjs))/g)].map(m=>m[1]);
  assert.deepEqual(scriptsUsed.filter(p=>!existsSync(p)),[],'todo comando `node tools/...` citado existe');
  const paths=[...text.matchAll(/`((?:docs|packages|tools|tests|examples)\/[A-Za-z0-9_./-]+|AGENTS\.md)`/g)].map(m=>m[1]);
  assert.ok(paths.length>=15,'o guia aponta os donos de cada assunto');
  assert.deepEqual(paths.filter(p=>!existsSync(p)),[],'todo caminho citado no guia existe no repositório');
  assert.ok(paths.some(p=>p.startsWith('docs/')&&p.endsWith('.md')),'e aponta os documentos');
});

test('F2: com o guia na mão, a IA de fora abre o projeto, consulta, testa e chega ao build',()=>{
  const text=guide(),scripts=pkg().scripts;
  const steps=firstDay(text);
  assert.ok(steps.length>=4,'a seção traz os quatro passos');
  assert.ok(steps.some(c=>/inspect/.test(c)),'passo de ver o mundo');
  assert.ok(steps.some(c=>/capabilities -- find/.test(c)),'passo de consultar uma capacidade');
  assert.ok(steps.some(c=>/\b(test|--test)\b/.test(c)),'passo de testar');
  assert.ok(steps.some(c=>c==='npm run build'),'passo de gerar o build');
  /* O que dá para rodar depressa roda de verdade: o comando sai do próprio guia. */
  const run=execFileSync(process.execPath,['tools/capabilities.ts','find','exportar jogo'],{encoding:'utf8'});
  assert.match(run,/game-export/,'a consulta do guia acha uma capacidade de verdade');
  const world=execFileSync(process.execPath,['tools/inspect.ts','--days','2','--template','farm'],{encoding:'utf8'});
  assert.ok(world.length>50,'o passo de ver o mundo responde');
  /* Sem as variáveis do corredor de testes na herança: senão o `node --test` filho se acha
     aninhado e não roda. É assim que uma IA de fora realmente chamaria o comando. */
  const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('NODE_TEST')));
  const tested=execFileSync(process.execPath,['--test','tests/rng.test.ts'],{encoding:'utf8',env:clean});
  assert.match(tested,/pass /,'o passo de testar roda um arquivo de verdade');
  assert.ok(existsSync('tests/rng.test.ts'),'o arquivo de exemplo do guia existe');
  /* O build é caro (uns 22 s) e roda no CI; aqui se cobra que o comando do guia é o do motor. */
  assert.equal(scripts.build,'tsc --noEmit && vite build','o build do guia é o build do motor');
  assert.ok(scripts.test.includes('node --test'),'o teste do guia é o teste do motor');
});

test('F2: o guia não promete o que o motor não tem',()=>{
  const text=guide();
  /* O que foi estacionado por decisão do criador fica dito como fora da fila, não como feito. */
  assert.ok(/lacuna/i.test(text),'o guia fala de lacuna declarada');
  assert.ok(/Projects\/<id>/.test(text),'e usa o caminho genérico de projeto, sem citar um jogo do criador');
  const caps=execFileSync(process.execPath,['tools/capabilities.ts','--json'],{encoding:'utf8'});
  const catalogue=JSON.parse(caps) as {capabilities:{id:string}[]};
  assert.ok(catalogue.capabilities.some(c=>c.id==='game-export'),'exportar jogo está no catálogo');
  const bytes=statSync('llms.txt').size;
  assert.ok(bytes<=6000,`o arquivo tem ${bytes} bytes`);
});
