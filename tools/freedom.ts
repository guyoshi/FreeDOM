#!/usr/bin/env node
/** FreeDOM Agent: a interface única de automação do motor (fase 1 do plano "FreeDOM pronta
 *  para IA"). Uma IA (ou o criador) usa o mesmo comando para descobrir se o ambiente está
 *  pronto, abrir um jogo de verdade numa sessão isolada, olhar o que a página mostra e
 *  fechá-la — com saída humana ou `--json`, e códigos de erro previsíveis.
 *
 *  Nada aqui mexe no save real do jogador: cada sessão é um Chromium com contexto novo,
 *  do zero, que morre no `agent stop`.
 */
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,openSync,readFileSync,statSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT,runDoctor} from './agent/doctor.ts';
import {findChromium} from './agent/browser.ts';
import {newSessionId,newToken,projectHash,freePort,listSessions,readSession,saveSession,sessionPath,sessionLogPath,removeSession,sleep,type Session} from './agent/session.ts';
import {call,alive} from './agent/client.ts';
import {validateWorkspace,inspectWorkspace} from '../packages/core/authoring.ts';

export const CLI_VERSION=1;
const HERE=dirname(fileURLToPath(import.meta.url));

export const EXIT={OK:0,INTERNAL:1,USAGE:2,PROJECT_NOT_FOUND:3,INVALID_PROJECT:3,NO_CHROMIUM:4,NO_SESSION:5,START_FAILED:6,NOT_YET:7,AMBIGUOUS:8,NOT_READY:9} as const;
export type CodeName=keyof typeof EXIT;
export class CliError extends Error{
  readonly code:CodeName;
  constructor(code:CodeName,message:string){super(message);this.code=code;}
}

const HELP=`FreeDOM Agent — interface única de automação do motor

Uso: freedom <comando> [opções]        (ou: npm run freedom -- <comando>)

Diagnóstico e projeto
  doctor [--project <arquivo>] [--no-browser] [--chromium <caminho>]
      Confere Node, Vite, Playwright, Chromium, permissão de gravar, o projeto (se dado)
      e o renderizador WebGL. Não cria sessão nem mexe em arquivo do criador.
  project validate <arquivo>     Valida um .freedom.json pela CLI de autoria (sem gravar nada).
  project inspect <arquivo>      Resumo do projeto (mapa, pessoas, receitas, módulos).

Sessão de jogo (Chromium isolado, sem tocar nos saves do jogador)
  agent start --project <arquivo> [--visible] [--software] [--viewport 1280x720] [--chromium <caminho>]
      Sobe o servidor do jogo e abre play.html com o projeto; devolve o id da sessão.
  agent status [--id <id>]       Sessões abertas e em que pé estão (limpa as que morreram).
  agent inspect [--id <id>]      O que a página mostra agora: título, tela de título, jogo
                                 carregado, contadores (freedomPerf), log de sessão, erros.
  agent screenshot --out <arquivo.png> [--id <id>]
      Foto da tela inteira (HUD, menus e canvas).
  agent stop [--id <id>]         Fecha a sessão (todas, se não disser o id) e o servidor.

Ainda não existe (próximas fases do plano)
  agent record | agent replay | agent test     (fase 3: gravação, replay e cenários)

Opções gerais
  --json        saída em JSON (para máquinas), também nos erros
  --help        esta ajuda (ou a do comando: freedom agent --help)
Códigos de saída: 0 ok, 2 uso errado, 3 projeto, 4 sem Chromium, 5 sem sessão,
  6 a sessão não abriu, 7 ainda não existe (fase seguinte), 8 mais de uma sessão aberta.
`;

const FLAG_KEYS=['project','out','id','viewport','chromium'];
const BOOL_KEYS=['json','help','visible','headless','software','no-browser'];

export type Parsed={words:string[];flags:Set<string>;values:Map<string,string>};
export function parseArgs(args:string[]):Parsed{
  const flags=new Set<string>(),values=new Map<string,string>(),words:string[]=[];
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(a==='--json')flags.add('json');
    else if(a==='--help'||a==='-h')flags.add('help');
    else if(a==='--visible'||a==='--headful')flags.add('visible');
    else if(a==='--headless')flags.add('headless');
    else if(a==='--software')flags.add('software');
    else if(a==='--no-browser')flags.add('no-browser');
    else if(a.startsWith('--')){
      const [key,many]=a.slice(2).split('=',2);
      if(BOOL_KEYS.includes(key))flags.add(key);
      else if(FLAG_KEYS.includes(key)){
        const value=many??args[++i];
        if(value===undefined||value==='')throw new CliError('USAGE',`A opção --${key} pede um valor.`);
        values.set(key,value);
      }else throw new CliError('USAGE',`Opção desconhecida: ${a} (veja freedom --help)`);
    }else words.push(a);
  }
  return {words,flags,values};
}

const mark=(ok:boolean)=>ok?'ok  ':'FALHA';

function humanDoctor(r:Awaited<ReturnType<typeof runDoctor>>){
  return r.checks.map(c=>`[${mark(c.ok)}] ${c.label}: ${c.detail}`).join('\n')
    +`\nResultado: ${r.ok?'tudo pronto':'algo falta'} (${r.code}) — motor ${r.engineVersion}`;
}

export function humanProject(p:Record<string,unknown>){
  const w=p as {id?:string;title?:string;profile?:string;scene?:Record<string,unknown>;recipes?:unknown[];modules?:string[]|unknown};
  const s=w.scene??{};
  return `${w.id??'?'} — ${w.title??'?'} (perfil ${w.profile??'?'})
  mapa ${String(s.width??'?')}×${String(s.height??'?')}, ${String(s.entities??'?')} pessoa(s), ${String(s.objects??'?')} objeto(s), ${String(s.regions??'?')} região(ões)
  ${w.recipes?.length??'?'} receita(s); módulos: ${Array.isArray(w.modules)?w.modules.join(', '):JSON.stringify(w.modules??'?')}`;
}

function readProject(abs:string){
  if(!existsSync(abs))throw new CliError('PROJECT_NOT_FOUND',`Projeto não encontrado: ${abs}`);
  let raw:unknown;
  try{raw=JSON.parse(readFileSync(abs,'utf8'));}
  catch(e){throw new CliError('INVALID_PROJECT',`O projeto não é JSON válido: ${e instanceof Error?e.message:String(e)}`);}
  try{return validateWorkspace(raw);}
  catch(e){throw new CliError('INVALID_PROJECT',`Projeto inválido: ${e instanceof Error?e.message:String(e)}`);}
}

async function resolveSession(id?:string):Promise<Session>{
  if(id){
    const s=readSession(id);
    if(!s)throw new CliError('NO_SESSION',`Sessão não encontrada: ${id}`);
    return s;
  }
  const all=listSessions();
  if(!all.length)throw new CliError('NO_SESSION','Nenhuma sessão aberta. Use: freedom agent start --project <arquivo>');
  if(all.length>1)throw new CliError('AMBIGUOUS',`Mais de uma sessão aberta (${all.map(s=>s.id).join(', ')}). Diga qual com --id.`);
  return all[0];
}

async function callSession<T>(s:Session,method:'GET'|'POST',path:string,body?:unknown):Promise<T>{
  let r;
  try{r=await call<T&{ok?:boolean;error?:{message?:string}}>(s,method,path,body);}
  catch{throw new CliError('NO_SESSION',`A sessão ${s.id} não respondeu (já foi fechada?). Veja: freedom agent status`);}
  if(!r.ok||r.data?.ok===false)throw new CliError('INTERNAL',r.data?.error?.message??`A sessão respondeu ${r.status}.`);
  return r.data;
}

function logTail(id:string){
  try{return readFileSync(sessionLogPath(id),'utf8').trim().split('\n').slice(-4).join(' | ').slice(0,300);}
  catch{return '';}
}

function cleanup(session:Session){
  for(const pid of [session.daemonPid,session.vitePid]){
    if(!pid)continue;
    try{process.kill(pid);}catch{/* já saiu */}
  }
  removeSession(session.id);
}

async function startAgent(p:Parsed){
  const project=p.values.get('project');
  if(!project)throw new CliError('USAGE','Informe o projeto: freedom agent start --project <arquivo.freedom.json>');
  const abs=resolve(process.cwd(),project);
  const w=readProject(abs);
  const rel=relative(ROOT,abs).replaceAll('\\','/');
  if(!rel||rel.startsWith('..'))throw new CliError('INVALID_PROJECT','O projeto precisa ficar dentro da pasta do FreeDOM: o servidor do jogo só serve de dentro dela.');
  const chromium=findChromium(p.values.get('chromium'));
  if(!chromium)throw new CliError('NO_CHROMIUM','Nenhum Chromium encontrado. Rode: freedom doctor');
  const mode=p.flags.has('visible')?'visible':'headless';
  const software=p.flags.has('software')||mode==='headless';
  const size=/^(\d+)x(\d+)$/.exec(p.values.get('viewport')??'1280x720');
  if(!size)throw new CliError('USAGE','--viewport no formato 1280x720.');
  const vitePort=await freePort();
  let controlPort=await freePort();
  while(controlPort===vitePort)controlPort=await freePort();
  const id=newSessionId();
  const engineVersion=(JSON.parse(readFileSync(join(ROOT,'package.json'),'utf8')) as {version?:string}).version??'?';
  const session:Session={
    version:1,id,projectRel:rel,projectAbs:abs,projectHash:projectHash(readFileSync(abs,'utf8')),
    url:`http://127.0.0.1:${vitePort}/play.html?projeto=${encodeURIComponent(rel)}`,
    vitePort,controlPort,token:newToken(),mode,software,
    viewport:{width:Number(size[1]),height:Number(size[2])},startedAt:new Date().toISOString(),
    daemonPid:0,vitePid:0,engineVersion,chromium:chromium.path,
  };
  saveSession(session);
  mkdirSync(dirname(sessionLogPath(id)),{recursive:true});
  const logFd=openSync(sessionLogPath(id),'a');
  const child=spawn(process.execPath,[join(HERE,'agent','daemon.ts'),'--session',sessionPath(id)],
    {cwd:ROOT,detached:true,stdio:['ignore',logFd,logFd],windowsHide:true});
  child.unref();
  session.daemonPid=child.pid??0;
  saveSession(session);
  type Status={ok?:boolean;state?:{ready?:boolean;fatal?:string};errors?:{count:number}};
  const deadline=Date.now()+120000;
  while(Date.now()<deadline){
    try{
      const r=await call<Status>(session,'GET','/status',undefined,2500);
      if(r.ok&&r.data?.ok&&r.data.state?.ready){
        const data={ok:true,action:'agent.start',
          session:{id,project:rel,url:session.url,mode,software,viewport:session.viewport,
            vitePort,controlPort,chromium:chromium.path,engineVersion,startedAt:session.startedAt},
          project:{id:w.project.id,title:w.project.title},state:r.data.state,errors:r.data.errors};
        return {exit:0,data,text:[
          `Sessão ${id} aberta: ${rel} (${w.project.id} — ${w.project.title})`,
          `Modo: ${mode}${software?', desenho por software':''} · tela ${session.viewport.width}x${session.viewport.height}`,
          `Página: ${session.url}`,
          `Olhe com: freedom agent inspect --id ${id} · feche com: freedom agent stop --id ${id}`,
        ].join('\n')};
      }
      if(r.ok&&r.data?.ok&&r.data.state?.fatal){
        cleanup(session);
        throw new CliError('START_FAILED',`A sessão não abriu: ${r.data.state.fatal}`);
      }
    }catch(e){if(e instanceof CliError)throw e;/* daemon ainda subindo */}
    await sleep(300);
  }
  const tail=logTail(id);
  cleanup(session);
  throw new CliError('START_FAILED',`A sessão não abriu em 120 s.${tail?' Log: '+tail:''}`);
}

type Status={ok?:boolean;state?:{ready?:boolean;fatal?:string;titleScreen?:boolean;title?:string;url?:string};errors?:{count:number;last?:string[]}};

async function sessionInfo(s:Session){
  const base={id:s.id,project:s.projectRel,url:s.url,mode:s.mode,software:s.software,viewport:s.viewport,
    startedAt:s.startedAt,engineVersion:s.engineVersion};
  try{
    const r=await call<Status>(s,'GET','/status',undefined,2500);
    if(r.ok&&r.data?.ok)return {session:base,running:true,state:r.data.state,errors:r.data.errors};
  }catch{/* respondeu não: caiu */}
  return {session:base,running:false};
}

async function statusAgent(p:Parsed){
  const only=p.values.get('id');
  const targets=only?[await resolveSession(only)]:listSessions();
  const sessions=[];
  for(const s of targets){
    const info=await sessionInfo(s);
    if(!info.running)removeSession(s.id);
    sessions.push(info);
  }
  const text=sessions.length
    ?sessions.map(i=>`${i.running?'aberta ':'caída  '} ${i.session.id} — ${i.session.project} (${i.session.mode}, ${i.session.viewport.width}x${i.session.viewport.height})`
        +(i.running?` · carregado: ${i.state?.ready?'sim':'não'} · tela de título: ${i.state?.titleScreen?'sim':'não'}`:'')).join('\n')
    :'Nenhuma sessão aberta.';
  return {exit:0,data:{ok:true,action:'agent.status',sessions},text};
}

async function inspectAgent(p:Parsed){
  const s=await resolveSession(p.values.get('id'));
  const data=await callSession<Record<string,unknown>>(s,'GET','/inspect');
  const page=data.page as {title?:string;url?:string;ready?:boolean;titleScreen?:boolean;loading?:boolean;
    canvases?:{w:number;h:number}[];text?:string;perf?:Record<string,number>|null;
    runLog?:{summary?:{entries?:number}}|null};
  const lines=[
    `Sessão ${s.id} — ${s.projectRel} (${s.mode}${s.software?', desenho por software':''}, ${s.viewport.width}x${s.viewport.height})`,
    `Página: "${page?.title??'?'}" ${page?.url??''}`,
    `Jogo carregado: ${page?.ready?'sim':'não'} · tela de título: ${page?.titleScreen?'sim':'não'} · carregando: ${page?.loading?'sim':'não'}`,
    `Canvas: ${(page?.canvases??[]).map(c=>`${c.w}x${c.h}`).join(', ')||'nenhum'}`,
    `Na tela: ${JSON.stringify((page?.text??'').replace(/\s+/g,' ').slice(0,120))}`,
    page?.perf?`Contadores: ${Object.entries(page.perf).slice(0,8).map(([k,v])=>`${k}=${v}`).join(' ')}`:'Contadores: (não publicados nesta página)',
    `Log de sessão: ${page?.runLog?.summary?.entries??(page?.runLog?'sem resumo':'não publicado')} entrada(s)`,
    `Erros do navegador: ${Array.isArray(data.errors)?data.errors.length:0}`,
  ];
  return {exit:0,data:{action:'agent.inspect',...data},text:lines.join('\n')};
}

async function screenshotAgent(p:Parsed){
  const out=p.values.get('out');
  if(!out)throw new CliError('USAGE','Informe o arquivo: freedom agent screenshot --out <arquivo.png>');
  const abs=resolve(process.cwd(),out);
  mkdirSync(dirname(abs),{recursive:true});
  const s=await resolveSession(p.values.get('id'));
  const data=await callSession<{path:string;bytes:number}>(s,'POST','/screenshot',{out:abs});
  return {exit:0,data:{action:'agent.screenshot',ok:true,session:s.id,...data},
    text:`Foto salva: ${data.path} (${Math.round(data.bytes/1024)} KB)`};
}

async function stopAgent(p:Parsed){
  const only=p.values.get('id');
  const targets=only?[await resolveSession(only)]:listSessions();
  const stopped:string[]=[];
  for(const s of targets){
    let up=false;
    try{up=(await call(s,'POST','/stop',undefined,5000)).ok;}catch{/* já caiu */}
    for(let i=0;i<20&&up;i++){await sleep(150);up=await alive(s);}
    if(up)cleanup(s);else removeSession(s.id);
    stopped.push(s.id);
  }
  return {exit:0,data:{ok:true,action:'agent.stop',stopped},
    text:stopped.length?`Sessão(ões) fechada(s): ${stopped.join(', ')}`:'Nenhuma sessão aberta.'};
}

async function doctorCommand(p:Parsed){
  const project=p.values.get('project');
  const relProject=project?relative(ROOT,resolve(process.cwd(),project)).replaceAll('\\','/'):undefined;
  const report=await runDoctor({project:relProject,browser:!p.flags.has('no-browser'),chromium:p.values.get('chromium')});
  const exit=report.ok?EXIT.OK:report.code==='NO_CHROMIUM'?EXIT.NO_CHROMIUM:report.code==='INVALID_PROJECT'?EXIT.INVALID_PROJECT:EXIT.NOT_READY;
  return {exit,data:{action:'doctor',...report},text:humanDoctor(report)};
}

async function projectCommand(words:string[],p:Parsed){
  const sub=words[0],file=words[1];
  if(!sub||!file||!['validate','inspect'].includes(sub))
    throw new CliError('USAGE','Use: freedom project validate <arquivo> ou freedom project inspect <arquivo>');
  const abs=resolve(process.cwd(),file);
  if(sub==='validate'){
    const w=readProject(abs);
    const data={ok:true,action:'project.validate',project:{id:w.project.id,title:w.project.title,profile:w.modules.profile,
      scenes:1+(w.project.maps?.length??0),recipes:w.recipes.length,modules:w.modules}};
    return {exit:0,data,text:`Projeto válido: ${w.project.id} — ${w.project.title}`};
  }
  if(!existsSync(abs))throw new CliError('PROJECT_NOT_FOUND',`Projeto não encontrado: ${abs}`);
  const report=inspectWorkspace(JSON.parse(readFileSync(abs,'utf8')));
  return {exit:0,data:{ok:true,action:'project.inspect',report},text:humanProject(report as Record<string,unknown>)};
}

/** Roda um comando do CLI e devolve código de saída, dados (JSON) e texto humano.
 *  Exportado para os testes chamarem direto, sem abrir processo. */
export async function run(argv:string[]):Promise<{exit:number;data:unknown;text:string}>{
  let json=false;
  try{
    const p=parseArgs(argv);
    json=p.flags.has('json');
    const [cmd,...words]=p.words;
    const done=(r:{exit:number;data:unknown;text:string})=>({...r,text:json?JSON.stringify(r.data,null,2):r.text});
    if(!cmd||cmd==='help'||p.flags.has('help'))
      return done({exit:0,
        data:{ok:true,action:'help',version:CLI_VERSION,phases:{now:1,ready:['doctor','project validate','project inspect','agent start','agent status','agent inspect','agent screenshot','agent stop'],later:['agent record (fase 3)','agent replay (fase 3)','agent test (fase 5)']}},
        text:HELP.trim()});
    if(cmd==='doctor')return done(await doctorCommand(p));
    if(cmd==='project')return done(await projectCommand(words,p));
    if(cmd!=='agent')throw new CliError('USAGE',`Comando desconhecido: ${cmd} (veja freedom --help)`);
    const sub=words[0]??'';
    if(['record','replay','test'].includes(sub))
      throw new CliError('NOT_YET',`agent ${sub} ainda não existe: é a fase 3 do plano (gravação, replay e cenários). A fase 1 tem doctor, start, status, inspect, screenshot e stop.`);
    if(sub==='start')return done(await startAgent(p));
    if(sub==='status')return done(await statusAgent(p));
    if(sub==='inspect')return done(await inspectAgent(p));
    if(sub==='screenshot')return done(await screenshotAgent(p));
    if(sub==='stop')return done(await stopAgent(p));
    throw new CliError('USAGE','Use: freedom agent start|status|inspect|screenshot|stop (veja freedom --help)');
  }catch(e){
    const err=e instanceof CliError?e:new CliError('INTERNAL',e instanceof Error?e.message:String(e));
    const data={ok:false,error:{code:err.code,message:err.message}};
    return {exit:EXIT[err.code],data,text:json?JSON.stringify(data,null,2):`erro (${err.code}): ${err.message}`};
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  void run(process.argv.slice(2)).then(r=>{
    process.stdout.write(r.text.endsWith('\n')?r.text:r.text+'\n');
    process.exitCode=r.exit;
  });
}



