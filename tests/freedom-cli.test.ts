import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run,EXIT,CliError,parseArgs} from '../tools/freedom.ts';
import {saveSession,listSessions,readSession,removeSession,sessionPath} from '../tools/agent/session.ts';
import type {Session} from '../tools/agent/session.ts';

/** Tudo o que estes testes fazem com sessões fica numa pasta temporária própria. */
function isolated(){
  const dir=mkdtempSync(join(tmpdir(),'freedom-cli-test-'));
  process.env.FREEDOM_AGENT_HOME=dir;
  return dir;
}

test('ajuda lista o que existe hoje e o que fica para depois',async ()=>{
  const r=await run(['--help']);
  assert.equal(r.exit,0);
  assert.match(r.text,/agent start --project/);
  assert.match(r.text,/Ainda não existe/);
  const j=await run(['help','--json']);
  const data=JSON.parse(j.text) as {phases:{ready:string[];later:string[]}};
  assert.ok(data.phases.ready.includes('agent start'));
  assert.ok(data.phases.ready.includes('agent inspect'));
  assert.ok(data.phases.later.some(x=>x.includes('MCP')));
});

test('ajuda mostra a projeção do query e o limite honesto',async ()=>{
  const r=await run(['--help']);
  assert.match(r.text,/query <coleção> \[id\] --project <arquivo> \[--progression <arquivo>\] \[--fields price,category\]/);
  assert.match(r.text,/campo que não existe em nenhuma linha volta em unknownFields/);
});

test('doctor devolve conferências em dados e nunca inventa sucesso',async ()=>{
  isolated();
  const r=await run(['doctor','--no-browser','--json']);
  assert.ok([EXIT.OK,EXIT.NO_CHROMIUM].includes(r.exit as 0|4),`código ${r.exit}`);
  const data=JSON.parse(r.text) as {ok:boolean;code:string;checks:{id:string;ok:boolean}[];engineVersion:string};
  for(const id of ['node','vite','playwright','chromium','write'])assert.ok(data.checks.some(c=>c.id===id),id);
  assert.equal(data.ok,data.checks.every(c=>c.ok));
  assert.match(data.engineVersion,/\d+\.\d+/);
});

test('projeto: valida o exemplo da engine e acusa arquivo ausente',async ()=>{
  isolated();
  const ok=await run(['project','validate','examples/demo/demo.freedom.json','--json']);
  assert.equal(ok.exit,0);
  assert.equal((JSON.parse(ok.text) as {project:{id:string}}).project.id,'meu-jogo');
  const missing=await run(['project','validate','nao/existe.freedom.json','--json']);
  assert.equal(missing.exit,EXIT.PROJECT_NOT_FOUND);
  assert.equal((JSON.parse(missing.text) as {error:{code:string}}).error.code,'PROJECT_NOT_FOUND');
  const bad=join(isolated(),'ruim.freedom.json');
  writeFileSync(bad,'{"schemaVersion":1}');
  const invalid=await run(['project','validate',bad,'--json']);
  assert.equal(invalid.exit,EXIT.INVALID_PROJECT);
});

test('sem sessão: inspect e screenshot explicam em vez de abrir nada',async ()=>{
  isolated();
  const r=await run(['agent','inspect','--json']);
  assert.equal(r.exit,EXIT.NO_SESSION);
  assert.equal((JSON.parse(r.text) as {error:{code:string}}).error.code,'NO_SESSION');
  const s=await run(['agent','screenshot','--json']);
  assert.equal(s.exit,EXIT.USAGE);
  const st=await run(['agent','status','--json']);
  assert.equal(st.exit,0);
  assert.deepEqual((JSON.parse(st.text) as {sessions:unknown[]}).sessions,[]);
});

test('record explica onde liga e agent test seletivo acusa domínio inexistente',async ()=>{
  const record=await run(['agent','record','--json']);
  assert.equal(record.exit,EXIT.NOT_YET);
  assert.match((JSON.parse(record.text) as {error:{message:string}}).error.message,/--record/);
  const selective=await run(['agent','test','dominio-que-nao-existe','--json']);
  assert.equal(selective.exit,EXIT.NOT_FOUND);
});

test('fase 3: step e replay acusam uso errado antes de abrir sessão',async ()=>{
  isolated();
  assert.equal((await run(['agent','step'])).exit,EXIT.NO_SESSION,'sem número, step vale 1 e a falta é a sessão');
  assert.equal((await run(['agent','step','0'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','step','muitos'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','replay'])).exit,EXIT.USAGE);
  const missing=await run(['agent','replay','nao/existe','--json']);
  assert.equal(missing.exit,EXIT.PROJECT_NOT_FOUND);
  /* Manifest que não é gravação do agente. */
  const wrong=join(isolated(),'manifest.json');
  writeFileSync(wrong,'{"kind":"outra-coisa"}');
  const notOurs=await run(['agent','replay',wrong,'--json']);
  assert.equal(notOurs.exit,EXIT.USAGE);
  const help=(await run(['--help'])).text;
  for(const word of ['agent step','agent replay','--deterministic','--record'])
    assert.ok(help.includes(word),word+' precisa estar na ajuda');
});

test('uso errado: comando e opção desconhecidos saem com USAGE',async ()=>{
  assert.equal((await run(['voar'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','start'])).exit,EXIT.USAGE);
  assert.throws(()=>parseArgs(['--invencao']),CliError);
  assert.equal((await run(['agent','start','--viewport','grande','--project','examples/demo/demo.freedom.json'])).exit,EXIT.USAGE);
});

test('ações de jogador (fase 2): uso errado é acusado antes de qualquer sessão',async ()=>{
  isolated();
  assert.equal((await run(['agent','key'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','key','ArrowRight','--times','0'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','key','ArrowRight','--hold','muito'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','drag','100,200'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','drag','cem,200','300,200'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wheel'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wheel','fundo'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','tap','aqui'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wait'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','wait','--for','ready','--timeout','ruim'])).exit,EXIT.USAGE);
  /* Sem sessão aberta, o clique explica que falta sessão em vez de reclamar do alvo. */
  const click=await run(['agent','click','--text','Novo jogo','--json']);
  assert.equal(click.exit,EXIT.NO_SESSION);
  const keyOk=await run(['agent','key','ArrowRight','--json']);
  assert.equal(keyOk.exit,EXIT.NO_SESSION);
  /* A ajuda já documenta as ações novas e os códigos novos. */
  const help=(await run(['--help'])).text;
  for(const word of ['agent key','agent click','agent drag','agent wheel','agent tap','agent wait','TIMEOUT'])
    assert.ok(help.includes(word),word+' precisa estar na ajuda');
});

test('fase 4: perf, visual e diagnose acusam uso errado antes de qualquer sessão',async ()=>{
  isolated();
  assert.equal((await run(['agent','perf','--seconds','0'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','perf','--seconds','muito'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','perf'])).exit,EXIT.NO_SESSION,'sem sessão, perf explica');
  assert.equal((await run(['agent','visual'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','visual','--name','tela'])).exit,EXIT.USAGE);
  assert.equal((await run(['agent','visual','--name','tela','--dir','saida'])).exit,EXIT.NO_SESSION);
  assert.equal((await run(['agent','diagnose'])).exit,EXIT.NO_SESSION);
  const help=(await run(['--help'])).text;
  for(const word of ['agent perf','agent visual','agent diagnose','VISUAL_DIFF','--tolerance','--update'])
    assert.ok(help.includes(word),word+' precisa estar na ajuda');
});

test('click pelo nome: nome exato primeiro e dois candidatos são ambiguidade, não adivinhação',async ()=>{
  /* A ilha ensinou (fase 5): "Sair" também está dentro de "Sair para o início" e o clique
     caía no botão errado dizendo que deu certo. O daemon tenta o nome exato, depois um único
     botão que contenha o texto, e recusa com AMBIGUOUS quando há mais de um. */
  const daemon=readFileSync('tools/agent/daemon.ts','utf8');
  assert.ok(daemon.includes("getByRole('button',{name:text,exact:true})"),'tenta o nome exato antes do parcial');
  assert.ok(daemon.includes("code:'AMBIGUOUS'"),'dois botões com o mesmo nome saem com AMBIGUOUS');
  assert.ok(daemon.includes("e.getAttribute('aria-label')"),'o clique pelo centro também acha botão só de ícone');
  const help=(await run(['--help'])).text;
  assert.ok(help.includes('AMBIGUOUS'),'a ajuda diz que nome repetido sai com AMBIGUOUS');
  assert.ok(help.includes('aria-label'),'a ajuda diz que botão só de ícone é achado pelo nome acessível');
});

test('arquivo de sessão: grava, lê, lista e some ao remover',()=>{
  const dir=isolated();
  const s:Session={version:1,id:'s-teste-abc123',projectRel:'examples/demo/demo.freedom.json',projectAbs:'/x/demo.freedom.json',
    projectHash:'0123456789abcdef',url:'http://127.0.0.1:51001/play.html',vitePort:51001,controlPort:51002,
    token:'0123456789abcdef0123456789abcdef',mode:'headless',software:true,
    viewport:{width:1280,height:720},startedAt:'2026-12-31T12:00:00.000Z',daemonPid:0,vitePid:0,engineVersion:'0.8.0',chromium:'/x/chrome'};
  saveSession(s);
  assert.ok(sessionPath('s-teste-abc123').startsWith(dir));
  assert.deepEqual(readSession('s-teste-abc123'),s);
  assert.equal(listSessions().length,1);
  removeSession('s-teste-abc123');
  assert.equal(listSessions().length,0);
  assert.equal(readSession('s-teste-abc123'),undefined);
});
