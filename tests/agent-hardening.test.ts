import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,type ChildProcess} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {createServer,type Server} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {run,EXIT,CliError,parseArgs} from '../tools/freedom.ts';
import {
  freePort,isSessionId,listInvalidSessions,listSessions,readSession,readSessionDetailed,
  removeSession,saveSession,sessionLogPath,sessionPath,sessionsDir,updateSession,validateSession,
  type Session,
} from '../tools/agent/session.ts';
import {call,probe,CallError} from '../tools/agent/client.ts';
import {validateActBody,validateDevBody,validateInspectParams,validatePerfBody,validateStepBody,validateWaitBody} from '../tools/agent/limits.ts';
import {readBody,DaemonError} from '../tools/agent/daemon.ts';

/** Tudo fica numa pasta temporária própria; nenhum processo real além de filhos
 *  descartáveis do próprio teste e servidores HTTP locais de mentira. */
function isolated(){
  const dir=mkdtempSync(join(tmpdir(),'freedom-hardening-test-'));
  process.env.FREEDOM_AGENT_HOME=dir;
  return dir;
}

let sessionSeq=0;
async function fakeSession(over:Partial<Session>={}):Promise<Session>{
  const vitePort=await freePort();
  let controlPort=await freePort();
  while(controlPort===vitePort)controlPort=await freePort();
  sessionSeq++;
  return {
    version:1,id:`s-teste${sessionSeq}-abc123`,
    projectRel:'examples/demo/demo.freedom.json',projectAbs:'/x/demo.freedom.json',
    projectHash:'0123456789abcdef',url:`http://127.0.0.1:${vitePort}/play.html`,
    vitePort,controlPort,token:'0123456789abcdef0123456789abcdef',
    mode:'headless',software:true,seed:null,deterministic:false,
    viewport:{width:1280,height:720},startedAt:new Date().toISOString(),
    daemonPid:0,vitePid:0,engineVersion:'0.8.0',chromium:'/x/chrome',...over,
  };
}

function sleeper():ChildProcess{
  return spawn(process.execPath,['-e','setTimeout(()=>{},60000)'],{stdio:'ignore'});
}
const isAlive=(pid:number)=>{try{process.kill(pid,0);return true;}catch{return false;}};

async function fakeServer(handler:(url:string,req:import('node:http').IncomingMessage,res:import('node:http').ServerResponse)=>void){
  const server=createServer((req,res)=>handler(req.url??'/',req,res));
  await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));
  const addr=server.address();
  const port=typeof addr==='object'&&addr?addr.port:0;
  return {server,port,close:()=>new Promise<void>(done=>{server.closeAllConnections();server.close(()=>done());})};
}

/* ---------- 1. Parser ---------- */

test('parser: valor com segundo = é preservado inteiro',()=>{
  assert.equal(parseArgs(['--set=price=700']).values.get('set'),'price=700');
  assert.equal(parseArgs(['--text=a=b']).values.get('text'),'a=b');
  assert.equal(parseArgs(['--for=text:a=b']).values.get('for'),'text:a=b');
  assert.equal(parseArgs(['--where=campo=valor']).values.get('where'),'campo=valor');
});

test('parser: booleana com valor é USAGE, --json=false não liga o JSON',async ()=>{
  assert.throws(()=>parseArgs(['--json=false']),CliError);
  assert.throws(()=>parseArgs(['--visible=x']),CliError);
  const r=await run(['--help','--json=false']);
  assert.equal(r.exit,EXIT.USAGE);
  assert.match(r.text,/flag sem valor/);
});

test('parser: opção não engole a flag seguinte e nomeia a causa',async ()=>{
  assert.throws(()=>parseArgs(['--project','--json']),
    (e:unknown)=>e instanceof CliError&&/--project pede um valor/.test(e.message));
  const r=await run(['agent','start','--project','--json']);
  assert.equal(r.exit,EXIT.USAGE);
  /* Valor que começa com -- continua possível na forma com =. */
  assert.equal(parseArgs(['--text=--json']).values.get('text'),'--json');
  /* Número negativo é consumido como valor e cai na validação de limite. */
  assert.equal(parseArgs(['--timeout','-5']).values.get('timeout'),'-5');
});

test('parser: repetição de opção única recusa; --set e --where acumulam',()=>{
  assert.throws(()=>parseArgs(['--id','a','--id','b']),CliError);
  assert.throws(()=>parseArgs(['--project','a','--project','b']),CliError);
  assert.equal(parseArgs(['--set','a=1','--set','b=2']).values.get('set'),'a=1\nb=2');
  assert.equal(parseArgs(['--where','a=1','--where','b=2']).values.get('where'),'a=1\nb=2');
});

test('parser: -- encerra as opções e -x é erro, número negativo é palavra',()=>{
  const p=parseArgs(['context','--','--algo','-x']);
  assert.deepEqual(p.words,['context','--algo','-x']);
  assert.throws(()=>parseArgs(['-x']),CliError);
  assert.deepEqual(parseArgs(['agent','wheel','-240']).words,['agent','wheel','-240']);
  assert.ok(parseArgs(['-h']).flags.has('help'));
});

/* ---------- 2. Limites na CLI (USAGE antes de tocar em sessão) ---------- */

test('limites CLI: viewport, seed, hold, times, steps, wait, step, perf, inspect',async ()=>{
  isolated();
  const usage=async (argv:string[])=>assert.equal((await run(argv)).exit,EXIT.USAGE,argv.join(' '));
  await usage(['agent','start','--project','examples/demo/demo.freedom.json','--viewport','0x0']);
  await usage(['agent','start','--project','examples/demo/demo.freedom.json','--viewport','99999x99999']);
  await usage(['agent','start','--project','examples/demo/demo.freedom.json','--seed','1.5']);
  await usage(['agent','start','--project','examples/demo/demo.freedom.json','--seed','0']);
  await usage(['agent','start','--project','examples/demo/demo.freedom.json','--seed','99999999999']);
  await usage(['agent','key','ArrowRight','--hold','10001']);
  await usage(['agent','key','ArrowRight','--hold','1.5']);
  await usage(['agent','key','ArrowRight','--times','201']);
  await usage(['agent','drag','1,2','3,4','--steps','abc']);
  await usage(['agent','drag','1,2','3,4','--hold','-1']);
  await usage(['agent','wait','--for','ready','--timeout','0']);
  await usage(['agent','wait','--for','ready','--timeout','120001']);
  await usage(['agent','wait','--for','condicao-inventada']);
  await usage(['agent','step','5001']);
  await usage(['agent','perf','--seconds','31']);
  await usage(['agent','perf','--seconds','0.1']);
  await usage(['agent','inspect','--limit','abc']);
  await usage(['agent','inspect','--limit','-5']);
  await usage(['agent','inspect','--limit','201']);
  await usage(['agent','inspect','--section','view,,world']);
  await usage(['agent','inspect','--entity','x'.repeat(129)]);
  await usage(['agent','click','--at','1,2','--button','meio']);
  await usage(['agent','click','--at','1,2','--text','Botão']);
  await usage(['agent','tap','999999,1']);
  await usage(['agent','wheel','999999']);
  await usage(['context','pesca','--tokens','-1']);
  await usage(['context','pesca','--tokens','abc']);
  await usage(['context','pesca','--limit','201']);
  await usage(['code','read','simbolo','--chars','0']);
  /* Zero explícito de hold é zero válido: passa da validação e falta é a sessão. */
  assert.equal((await run(['agent','drag','1,2','3,4','--hold','0'])).exit,EXIT.NO_SESSION);
});

test('limites CLI: visual inválido não cria pasta nem tira foto',async ()=>{
  const dir=isolated();
  const folder=join(dir,'visual-nao-criar');
  const r=await run(['agent','visual','--name','tela','--dir',folder,'--tolerance','2']);
  assert.equal(r.exit,EXIT.USAGE);
  assert.equal(existsSync(folder),false);
  assert.equal((await run(['agent','visual','--name','tela','--dir',folder,'--threshold','300'])).exit,EXIT.USAGE);
  assert.equal(existsSync(folder),false);
});

/* ---------- 2b. Limites no daemon (mesmas faixas, sem grampear) ---------- */

test('limites daemon: ação fora da faixa recusa, zero explícito fica zero',()=>{
  assert.equal(validateActBody({type:'drag',from:{x:0,y:0},to:{x:1,y:1},hold:0}).ok,true);
  const drag=validateActBody({type:'drag',from:{x:0,y:0},to:{x:1,y:1},hold:0});
  assert.ok(drag.ok&&drag.value.hold===0);
  assert.equal(validateActBody({type:'drag',from:{x:0,y:0},to:{x:1,y:1},steps:'abc'}).ok,false);
  assert.equal(validateActBody({type:'drag',from:{x:0,y:0},to:{x:1,y:1},hold:Number.NaN}).ok,false);
  assert.equal(validateActBody({type:'key',key:'a',hold:1.5}).ok,false);
  assert.equal(validateActBody({type:'key',key:'a',times:201}).ok,false);
  assert.equal(validateActBody({type:'click',x:1,y:2,button:'meio'}).ok,false);
  assert.equal(validateActBody({type:'click',x:Number.NaN,y:2}).ok,false);
  assert.equal(validateActBody({type:'wheel',dy:'fundo'}).ok,false);
  assert.equal(validateActBody({type:'tap',x:999999,y:1}).ok,false);
  assert.equal(validatePerfBody({seconds:31}).ok,false);
  assert.equal(validateStepBody({ticks:5001}).ok,false);
  assert.equal(validateStepBody({ticks:2.5}).ok,false);
  assert.equal(validateWaitBody({for:'ready',timeoutMs:120001}).ok,false);
  assert.equal(validateWaitBody({for:'inventada',timeoutMs:1000}).ok,false);
  assert.equal(validateInspectParams(new URLSearchParams('limit=-5')).ok,false);
  assert.equal(validateInspectParams(new URLSearchParams('limit=abc')).ok,false);
  const okParams=validateInspectParams(new URLSearchParams('sections=view,world&limit=10'));
  assert.ok(okParams.ok&&okParams.value.limit===10);
  const entityParams=validateInspectParams(new URLSearchParams('sections=residents&entity=ana'));
  assert.ok(entityParams.ok&&entityParams.value.entity==='ana','--entity atravessa a validação do daemon');
  assert.equal(validateInspectParams(new URLSearchParams('entity=')).ok,false);
  assert.equal(validateInspectParams(new URLSearchParams('entity='+encodeURIComponent('a\nb'))).ok,false);
  assert.equal(validateInspectParams(new URLSearchParams('entity='+'x'.repeat(129))).ok,false);
  /* Ajustes de teste (agent dev): só a lista fechada; o resto vai como veio para a página. */
  assert.equal(validateDevBody({action:'import',arg:'{}'}).ok,true);
  assert.equal(validateDevBody({action:'camera',arg:'mira'}).ok,true);
  assert.equal(validateDevBody({action:'inventada'}).ok,false);
  assert.equal(validateDevBody({}).ok,false);
  assert.equal(validateDevBody({action:123}).ok,false);
});

test('daemon: corpo JSON inválido e gigante têm erro próprio',async ()=>{
  const req=(text:string)=>Readable.from([Buffer.from(text)]) as never;
  await assert.rejects(readBody(req('{quebrado')),
    (e:unknown)=>e instanceof DaemonError&&e.code==='USAGE'&&/não é JSON válido/.test(e.message));
  await assert.rejects(readBody(req('[1,2]')),
    (e:unknown)=>e instanceof DaemonError&&/objeto JSON/.test(e.message));
  await assert.rejects(readBody(req('{"a":"'+'x'.repeat(200)+'"}'),64),
    (e:unknown)=>e instanceof DaemonError&&e.status===413);
  assert.deepEqual(await readBody(req('{"a":1}')), {a:1});
  assert.deepEqual(await readBody(req('')), {});
});

/* ---------- 3. Arquivo de sessão ---------- */

test('sessão: escrita atômica sem temporário sobrando e permissão só do usuário',async ()=>{
  isolated();
  const s=await fakeSession();
  saveSession(s);
  assert.deepEqual(readSession(s.id),s);
  const files=readdirSync(sessionsDir());
  assert.deepEqual(files.filter(f=>f.endsWith('.tmp')),[]);
  if(process.platform!=='win32')
    assert.equal(statSync(sessionPath(s.id)).mode&0o777,0o600);
});

test('sessão: atualização de um lado preserva o pid do outro',async ()=>{
  isolated();
  const s=await fakeSession();
  saveSession(s);
  updateSession(s.id,{daemonPid:111});
  updateSession(s.id,{vitePid:222});
  const after=readSession(s.id);
  assert.equal(after?.daemonPid,111);
  assert.equal(after?.vitePid,222);
});

test('sessão: campo inválido de cada tipo é recusado com motivo',async ()=>{
  const s=await fakeSession();
  const mutations:[string,Record<string,unknown>][]=[
    ['version',{version:2}],
    ['id',{id:'../../algo'}],
    ['projectRel',{projectRel:'../fora.freedom.json'}],
    ['projectHash',{projectHash:'abc'}],
    ['vitePort',{vitePort:0}],
    ['controlPort igual',{controlPort:s.vitePort}],
    ['token',{token:'curto'}],
    ['mode',{mode:'janela'}],
    ['software',{software:'sim'}],
    ['seed',{seed:1.5}],
    ['viewport',{viewport:{width:10,height:720}}],
    ['startedAt',{startedAt:123}],
    ['daemonPid',{daemonPid:-1}],
    ['vitePid',{vitePid:1.5}],
    ['url porta errada',{url:`http://127.0.0.1:${s.controlPort}/play.html`}],
    ['url externa',{url:`http://exemplo.com:${s.vitePort}/play.html`}],
  ];
  for(const [label,patch] of mutations){
    const check=validateSession({...s,...patch},s.id);
    assert.ok('reason' in check,`${label} devia ser recusado`);
  }
  assert.ok('session' in validateSession(s,s.id));
  const mismatch=validateSession(s,'s-outra-abc123');
  assert.ok('reason' in mismatch&&/difere do nome/.test(mismatch.reason));
});

test('sessão: id com travessia não lê, não remove e não vira caminho',async ()=>{
  const dir=isolated();
  const outside=join(dir,'fora.json');
  writeFileSync(outside,'{"version":1}');
  assert.equal(isSessionId('../../fora'),false);
  assert.equal(readSession('../../fora'),undefined);
  assert.equal(readSessionDetailed('../../fora').kind,'invalid');
  assert.equal(removeSession('../../fora'),false);
  assert.equal(existsSync(outside),true,'arquivo fora da pasta de sessões intacto');
  assert.throws(()=>sessionPath('../../fora'));
  assert.throws(()=>sessionLogPath('../x'));
  const r=await run(['agent','inspect','--id','../../fora']);
  assert.equal(r.exit,EXIT.USAGE);
});

test('sessão: arquivo inválido aparece no status sem matar pid dele',async ()=>{
  isolated();
  const child=sleeper();
  try{
    const s=await fakeSession({daemonPid:child.pid??0});
    mkdirSync(sessionsDir(),{recursive:true});
    writeFileSync(join(sessionsDir(),s.id+'.json'),
      JSON.stringify({...s,token:'token-quebrado'}));
    assert.equal(listSessions().length,0);
    const invalid=listInvalidSessions();
    assert.equal(invalid.length,1);
    assert.match(invalid[0].reason,/token/);
    const r=await run(['agent','status','--json']);
    assert.equal(r.exit,0);
    const data=JSON.parse(r.text) as {invalidFiles:{file:string}[]};
    assert.equal(data.invalidFiles.length,1);
    assert.ok(isAlive(child.pid!),'pid de arquivo inválido não foi morto');
  }finally{child.kill();}
});

/* ---------- 4. Ciclo de vida: identidade antes de matar ---------- */

test('status/stop: pid reciclado gravado numa sessão morta não é morto',async ()=>{
  isolated();
  const child=sleeper();
  try{
    const s=await fakeSession({
      daemonPid:child.pid??0,vitePid:child.pid??0,
      startedAt:new Date(Date.now()-3600000).toISOString(),
    });
    saveSession(s);
    const r=await run(['agent','status','--json']);
    const data=JSON.parse(r.text) as {sessions:{health:string}[]};
    assert.equal(data.sessions[0].health,'dead');
    assert.equal(readSession(s.id),undefined,'arquivo limpo depois de morte confirmada');
    assert.ok(isAlive(child.pid!),'processo alheio com pid reciclado continua vivo');
  }finally{child.kill();}
});

test('status: daemon lento mas vivo não é limpo nem morto',async ()=>{
  isolated();
  const child=sleeper();
  const slow=await fakeServer((url,_req,res)=>{
    setTimeout(()=>{res.writeHead(200,{'content-type':'application/json'});
      res.end(JSON.stringify({ok:true,pong:true}));},3000);
  });
  try{
    const s=await fakeSession({daemonPid:child.pid??0,controlPort:slow.port});
    saveSession(s);
    const r=await run(['agent','status','--json']);
    const data=JSON.parse(r.text) as {sessions:{health:string;note?:string}[]};
    assert.equal(data.sessions[0].health,'unreachable');
    assert.match(data.sessions[0].note??'',/não prova morte/);
    assert.ok(readSession(s.id),'arquivo da sessão lenta ficou');
    assert.ok(isAlive(child.pid!),'daemon lento não foi morto');
  }finally{child.kill();await slow.close();}
});

test('status/stop: Vite órfão sem identidade não é morto e fica relatado',async ()=>{
  isolated();
  const child=sleeper();
  const vite=await fakeServer((_url,_req,res)=>{
    res.writeHead(200,{'content-type':'text/html'});
    res.end('<script type="module" src="/packages/studio/player.ts"></script>');
  });
  try{
    const s=await fakeSession({
      daemonPid:child.pid??0,vitePid:child.pid??0,vitePort:vite.port,
      url:`http://127.0.0.1:${vite.port}/play.html`,
      startedAt:new Date(Date.now()-3600000).toISOString(),
    });
    saveSession(s);
    const status=await run(['agent','status','--json']);
    const sdata=JSON.parse(status.text) as {sessions:{health:string}[]};
    assert.equal(sdata.sessions[0].health,'orphan-vite');
    const stop=await run(['agent','stop','--id',s.id,'--json']);
    const tdata=JSON.parse(stop.text) as {stopped:string[];leftovers:string[]};
    assert.deepEqual(tdata.stopped,[]);
    assert.match(tdata.leftovers.join(' '),/não foi morto/);
    assert.ok(readSession(s.id),'arquivo ficou para não perder o rastro');
    assert.ok(isAlive(child.pid!),'pid não confirmado não foi morto');
  }finally{child.kill();await vite.close();}
});

test('stop: daemon vivo fecha pelo /stop sem matar o pid declarado',async ()=>{
  isolated();
  const child=sleeper();
  let serverRef:Server|undefined;
  let sessionId='';
  const fake=await fakeServer((url,_req,res)=>{
    if(url==='/ping'){
      res.writeHead(200,{'content-type':'application/json'});
      res.end(JSON.stringify({ok:true,pong:true,id:sessionId,pid:child.pid,vitePid:0,ready:true}));
    }else if(url==='/stop'){
      res.writeHead(200,{'content-type':'application/json'});
      res.end(JSON.stringify({ok:true,stopping:true}));
      setTimeout(()=>{serverRef?.closeAllConnections();serverRef?.close();},50);
    }else{res.writeHead(404);res.end('{}');}
  });
  serverRef=fake.server;
  const s=await fakeSession({daemonPid:child.pid??0,controlPort:fake.port});
  sessionId=s.id;
  try{
    saveSession(s);
    const r=await run(['agent','stop','--id',s.id,'--json']);
    const data=JSON.parse(r.text) as {stopped:string[];leftovers:string[]};
    assert.deepEqual(data.stopped,[s.id]);
    assert.deepEqual(data.leftovers,[]);
    assert.equal(readSession(s.id),undefined);
    assert.ok(isAlive(child.pid!),'fechou pelo /stop, sem precisar matar pid');
  }finally{child.kill();await fake.close().catch(()=>{});}
});

/* ---------- 5. Diagnóstico distinto ---------- */

test('cliente: timeout, conexão recusada e prazo inválido são distintos',async ()=>{
  isolated();
  const slow=await fakeServer((_url,_req,res)=>{
    setTimeout(()=>{res.writeHead(200);res.end('{}');},1500);
  });
  try{
    const s=await fakeSession({controlPort:slow.port});
    await assert.rejects(call(s,'GET','/status',undefined,200),
      (e:unknown)=>e instanceof CallError&&e.kind==='timeout'&&/200 ms/.test(e.message));
    const dead=await fakeSession();
    await assert.rejects(call(dead,'GET','/status',undefined,2000),
      (e:unknown)=>e instanceof CallError&&e.kind==='refused');
    await assert.rejects(call(dead,'GET','/status',undefined,Number.NaN),TypeError);
    await assert.rejects(call(dead,'GET','/status',undefined,-5),TypeError);
    assert.equal((await probe(dead)).kind,'dead');
  }finally{await slow.close();}
});

test('token recusado tem código próprio (15) e status não limpa a sessão',async ()=>{
  isolated();
  const fake=await fakeServer((_url,_req,res)=>{
    res.writeHead(403,{'content-type':'application/json'});
    res.end(JSON.stringify({ok:false,error:{code:'BAD_TOKEN',message:'Token recusado: o arquivo de sessão não combina com este daemon.'}}));
  });
  try{
    const s=await fakeSession({controlPort:fake.port});
    saveSession(s);
    assert.equal((await probe(s)).kind,'bad-token');
    const inspect=await run(['agent','inspect','--id',s.id,'--json']);
    assert.equal(inspect.exit,EXIT.BAD_TOKEN);
    assert.equal((JSON.parse(inspect.text) as {error:{code:string}}).error.code,'BAD_TOKEN');
    const status=await run(['agent','status','--json']);
    const data=JSON.parse(status.text) as {sessions:{health:string}[]};
    assert.equal(data.sessions[0].health,'bad-token');
    assert.ok(readSession(s.id),'sessão com token recusado não foi apagada');
  }finally{await fake.close();}
});

test('sessão morta: inspect diz NO_SESSION por conexão recusada, não timeout',async ()=>{
  isolated();
  const s=await fakeSession();
  saveSession(s);
  const r=await run(['agent','inspect','--id',s.id,'--json']);
  assert.equal(r.exit,EXIT.NO_SESSION);
  assert.match((JSON.parse(r.text) as {error:{message:string}}).error.message,/conexão recusada/);
});
