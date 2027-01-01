#!/usr/bin/env node
/** FreeDOM Agent: a interface única de automação do motor (fase 1 do plano "FreeDOM pronta
 *  para IA"). Uma IA (ou o criador) usa o mesmo comando para descobrir se o ambiente está
 *  pronto, abrir um jogo de verdade numa sessão isolada, olhar o que a página mostra e
 *  fechá-la — com saída humana ou `--json`, e códigos de erro previsíveis.
 *
 *  Nada aqui mexe no save real do jogador: cada sessão é um Chromium com contexto novo,
 *  do zero, que morre no `agent stop`.
 */
import {spawn,spawnSync} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,openSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT,runDoctor} from './agent/doctor.ts';
import {findChromium} from './agent/browser.ts';
import {newSessionId,newToken,projectHash,freePort,listSessions,readSession,saveSession,sessionPath,sessionLogPath,removeSession,sleep,agentHome,type Session} from './agent/session.ts';
import {call,alive} from './agent/client.ts';
import {decodePng,encodePng,comparePng} from './agent/png.ts';
import {validateWorkspace,inspectWorkspace} from '../packages/core/authoring.ts';

export const CLI_VERSION=1;
const HERE=dirname(fileURLToPath(import.meta.url));

export const EXIT={OK:0,INTERNAL:1,USAGE:2,PROJECT_NOT_FOUND:3,INVALID_PROJECT:3,NO_CHROMIUM:4,NO_SESSION:5,START_FAILED:6,NOT_YET:7,AMBIGUOUS:8,NOT_READY:9,TIMEOUT:10,NOT_FOUND:11,NO_TEST_MODE:12,REPLAY_DIFF:13,VISUAL_DIFF:14} as const;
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

Contexto cirúrgico para IA (offline, saída limitada)
  context <termo...> [--limit N] [--tokens N]
      Arquivos, símbolos, testes, docs e relações do domínio, sem ler o repositório inteiro.
  code find|read|references|impact <símbolo> [--limit N]
  code outline <arquivo> | code index [--full]
      Símbolo/método, código só dele, referências sintáticas, impacto e índice incremental.
  query <coleção> [id] --project <arquivo> [--progression <arquivo>]
        [--category X] [--milestone N] [--trait X] [--requires item] [--limit N]
      item|building|resident|recipe|milestone|animal|dialogue|skill|map|offer; sem base64/mapa gigante.
  edit <coleção> <id> --project <arquivo> --set campo=valor [--set outro=valor] [--dry-run|--apply]
  edit undo --project <arquivo>
      Dry-run é o padrão; --apply grava atômico, valida, detecta concorrência e guarda undo.
  test <domínio|affected|all> [--files a,b]
      Testes seletivos por domínio ou arquivos alterados; all só quando pedido.
  benchmark [--project <arquivo>]
      Mede índice, validação, consulta, edição dry-run, memória e tamanhos/tokens estimados.

Sessão de jogo (Chromium isolado, sem tocar nos saves do jogador)
  agent start --project <arquivo> [--visible] [--software] [--touch] [--viewport 1280x720] [--chromium <caminho>]
      Sobe o servidor do jogo e abre play.html com o projeto; devolve o id da sessão.
  agent status [--id <id>]       Sessões abertas e em que pé estão (limpa as que morreram).
  agent inspect [--section view,world,ui,residents,inventory,tasks,relationships,visitors,construction,economy,progression,crops,animals,climate,routines,runLog] [--limit N] [--id <id>]
      O que a página mostra agora: título, tela de título, jogo carregado, canvas, contadores
      (freedomPerf), log de sessão, erros, e as seções somente leitura registradas pela página
      (view = câmera/caixa do mapa; world = quem está no mapa e onde; ui = botões, diálogos,
      recado; runLog = resumo e entradas do log). --limit corta listas compridas.
  agent screenshot --out <arquivo.png> [--id <id>]
      Foto da tela inteira (HUD, menus e canvas).
  agent key <tecla> [--hold ms] [--times N] [--id <id>]
      Aperta uma tecla (--hold segura, para andar; --times repete).
  agent click (--at x,y | --world x,y | --text "Rótulo") [--button left|right|middle] [--id <id>]
      Clica num ponto da tela, num ponto do mapa (câmera/zoom aplicados pela página) ou num
      botão pelo nome (--text: primeiro o nome exato, depois um único botão que contenha o
      texto; dois candidatos saem com AMBIGUOUS, código 8, em vez de clicar no errado). Botão
      só de ícone é achado pelo nome acessível (aria-label), que a seção ui mostra em label.
  agent drag x1,y1 x2,y2 [--steps N] [--hold ms] [--id <id>]
      Arrasta com o mouse (mapa, item, câmera).
  agent wheel <dy> [--at x,y] [--id <id>]
      Roda do mouse (dy negativo aproxima o zoom).
  agent tap x,y [--id <id>]
      Toque de tela (precisa de sessão com --touch; sem isso, vira clique).
  agent wait --for ready|title|playing|dialog|no-dialog|text:<trecho>|notext:<trecho>|sel:<css>|log>=N [--timeout ms] [--id <id>]
      Espera uma condição de verdade (não um tempo fixo); estourou o tempo, sai com TIMEOUT.
  agent key <tecla> --down | --up [--id <id>]
      Segura ou solta uma tecla (para andar em modo de teste, entre um step e outro).
  agent step <N> [--id <id>]
      Avança N turnos do jogo na hora (sessão com --deterministic); devolve o hash do estado.
  agent replay <pasta|manifest.json>
      Repete uma gravação (sessão nova, mesma semente e modo de teste) e compara o hash do
      estado em cada checkpoint; diferença sai com REPLAY_DIFF.
  agent perf [--seconds N] [--out arq.json] [--id <id>]
      Mede FPS, tempos de quadro (média, p50, p95, p99, pior), quadros longos (>50 ms), o
      trabalho por segundo (contadores do motor), boot, canvas, pilha e renderizador. Em
      headless o desenho é por software: é referência, não medida de GPU real.
  agent visual --name <nome> --dir <pasta> [--update] [--tolerance 0.002] [--threshold 32] [--out arq.json]
      Compara a tela com a baseline <pasta>/<nome>.png. Baseline que falta é criada (e dito;
      não é aprovada escondida); --update troca de propósito. Grava .actual.png e .diff.png;
      passou da tolerância sai com VISUAL_DIFF (14) e salva um diagnóstico.
  agent diagnose [--out <pasta>] [--id <id>]
      Salva um pacote de diagnóstico: inspeção completa, medição curta, log da partida e foto.
  agent stop [--id <id>]         Fecha a sessão (todas, se não disser o id) e o servidor.
      Com --record <pasta> no start: ao fechar, gravam-se video.webm, trace.zip, events.jsonl
      e manifest.json (linha do tempo das ações, checkpoints, erros; sem áudio).

Ainda não existe (próximas fases do plano)
  agent record                    (a gravação liga no start com --record <pasta>)
  agent test <domínio>            (mesmo teste seletivo de freedom test)

Opções gerais
  --json        saída em JSON (para máquinas), também nos erros
  --help        esta ajuda (ou a do comando: freedom agent --help)
Códigos de saída: 0 ok, 2 uso errado, 3 projeto, 4 sem Chromium, 5 sem sessão,
  6 a sessão não abriu, 7 ainda não existe (fase seguinte), 8 mais de uma sessão aberta,
  10 tempo esgotado na espera, 11 botão/texto não achado na tela, 12 sessão fora do modo
  de teste, 13 o replay divergiu do gravado, 14 a imagem passou da tolerância visual.
`;

const FLAG_KEYS=['project','progression','out','id','viewport','chromium','at','world','text','button','hold','times','for','timeout','section','limit','steps','seed','record','name','dir','tolerance','threshold','seconds','tokens','chars','category','milestone','trait','requires','set','where','files','expect-hash'];
const BOOL_KEYS=['json','help','visible','headless','software','no-browser','touch','deterministic','down','up','update','full','dry-run','apply'];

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
    else if(a==='--touch')flags.add('touch');
    else if(a==='--deterministic')flags.add('deterministic');
    else if(a==='--down')flags.add('down');
    else if(a==='--up')flags.add('up');
    else if(a==='--update')flags.add('update');
    else if(a.startsWith('--')){
      const [key,many]=a.slice(2).split('=',2);
      if(BOOL_KEYS.includes(key))flags.add(key);
      else if(FLAG_KEYS.includes(key)){
        const value=many??args[++i];
        if(value===undefined||value==='')throw new CliError('USAGE',`A opção --${key} pede um valor.`);
        values.set(key,values.has(key)?values.get(key)+'\n'+value:value);
      }else throw new CliError('USAGE',`Opção desconhecida: ${a} (veja freedom --help)`);
    }else words.push(a);
  }
  return {words,flags,values};
}

const mark=(ok:boolean)=>ok?'ok  ':'FALHA';

function humanDoctor(r:Awaited<ReturnType<typeof runDoctor>>){
  return r.checks.map(c=>`[${mark(c.ok)}] ${c.label}: ${c.detail}`+(c.solution?`\n  solução: ${c.solution}`:'')).join('\n')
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

async function callSession<T>(s:Session,method:'GET'|'POST',path:string,body?:unknown,timeoutMs?:number):Promise<T>{
  let r;
  try{r=await call<T&{ok?:boolean;error?:{code?:string;message?:string}}>(s,method,path,body,timeoutMs);}
  catch{throw new CliError('NO_SESSION',`A sessão ${s.id} não respondeu (já foi fechada?). Veja: freedom agent status`);}
  if(!r.ok||r.data?.ok===false){
    const code=r.data?.error?.code;
    const known=code&&code in EXIT?code as CodeName:'INTERNAL';
    throw new CliError(known,r.data?.error?.message??`A sessão respondeu ${r.status}.`);
  }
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
  /* Fase 3: semente do sorteio, modo de teste (o tempo só anda por step) e gravação. */
  const deterministic=p.flags.has('deterministic');
  const seedRaw=p.values.get('seed');
  if(seedRaw!==undefined&&!Number.isFinite(Number(seedRaw)))throw new CliError('USAGE','--seed pede um número inteiro.');
  const seed=seedRaw!==undefined?Math.floor(Number(seedRaw)):(deterministic?1:null);
  const recordArg=p.values.get('record');
  const recordDir=recordArg?resolve(process.cwd(),recordArg):undefined;
  if(recordDir){
    try{mkdirSync(recordDir,{recursive:true});}
    catch(e){throw new CliError('USAGE',`Não deu para criar a pasta da gravação (${recordDir}): ${e instanceof Error?e.message:String(e)}`);}
  }
  const pageUrl=new URL(`http://127.0.0.1:${vitePort}/play.html`);
  pageUrl.searchParams.set('projeto',rel);
  if(seed!==null)pageUrl.searchParams.set('seed',String(seed));
  if(deterministic)pageUrl.searchParams.set('teste','1');
  const session:Session={
    version:1,id,projectRel:rel,projectAbs:abs,projectHash:projectHash(readFileSync(abs,'utf8')),
    url:pageUrl.toString(),
    vitePort,controlPort,token:newToken(),mode,software,touch:p.flags.has('touch'),
    seed,deterministic,recordDir,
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
            seed,deterministic,recordDir:recordDir??null,
            vitePort,controlPort,chromium:chromium.path,engineVersion,startedAt:session.startedAt},
          project:{id:w.project.id,title:w.project.title},state:r.data.state,errors:r.data.errors};
        return {exit:0,data,text:[
          `Sessão ${id} aberta: ${rel} (${w.project.id} — ${w.project.title})`,
          `Modo: ${mode}${software?', desenho por software':''} · tela ${session.viewport.width}x${session.viewport.height}`,
          ...(deterministic?[`Teste determinístico: semente ${seed}, o tempo só anda com: freedom agent step <N>`]:seed!==null?[`Semente ${seed}`]:[]),
          ...(recordDir?[`Gravando em: ${recordDir} (vídeo, trace, eventos e manifest ao fechar)`]:[]),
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
    if(!info.running)cleanup(s);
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
  const query=new URLSearchParams();
  if(p.values.get('section'))query.set('sections',p.values.get('section')!);
  if(p.values.get('limit'))query.set('limit',p.values.get('limit')!);
  const data=await callSession<Record<string,unknown>>(s,'GET','/inspect'+(query.size?'?'+query.toString():''));
  const page=data.page as {title?:string;url?:string;ready?:boolean;titleScreen?:boolean;loading?:boolean;
    canvases?:{w:number;h:number}[];text?:string;perf?:Record<string,number>|null;
    runLog?:{summary?:{entries?:number}}|null};
  const lines=[
    `Sessão ${s.id} — ${s.projectRel} (${s.mode}${s.software?', desenho por software':''}, ${s.viewport.width}x${s.viewport.height})`,
    `Página: "${page?.title??'?'}" ${page?.url??''}`,
    `Jogo carregado: ${page?.ready?'sim':'não'} · tela de título: ${page?.titleScreen?'sim':'não'} · carregando: ${page?.loading?'sim':'não'}`,
    `Canvas: ${(page?.canvases??[]).map(c=>`${c.w}x${c.h}`).join(', ')||'nenhum'}`,
    `Na tela: ${JSON.stringify((page?.text??'').replace(/\s+/g,' ').slice(0,120))}`,
    ((data.inspection as {sections?:{id:string}[]}|null)?.sections?.length
      ?`Seções: ${(data.inspection as {sections:{id:string}[]}).sections.map(x=>x.id).join(', ')}`
      :'Seções: (nenhuma publicada por esta página)'),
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
    /* Com gravação o fechamento grava vídeo e trace: dá tempo de terminar antes de forçar. */
    for(let i=0;i<(s.recordDir?140:24)&&up;i++){await sleep(s.recordDir?250:150);up=await alive(s);}
    if(up)cleanup(s);else removeSession(s.id);
    stopped.push(s.id);
  }
  return {exit:0,data:{ok:true,action:'agent.stop',stopped},
    text:stopped.length?`Sessão(ões) fechada(s): ${stopped.join(', ')}`:'Nenhuma sessão aberta.'};
}

const xy=(value:string,label:string)=>{
  const m=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(value.trim());
  if(!m)throw new CliError('USAGE',`${label} no formato x,y (ex.: 640,360).`);
  return {x:Number(m[1]),y:Number(m[2])};
};

/** Ações de jogador (fase 2): teclado, mouse, roda, toque e espera semântica. Tudo vai pelo
 *  daemon e acontece na página de verdade, como um jogador faria — nada de mexer no estado. */
async function keyAgent(words:string[],p:Parsed){
  const key=words[0];
  if(!key)throw new CliError('USAGE','Diga a tecla: freedom agent key ArrowRight [--hold 500] [--times 3]');
  const hold=Number(p.values.get('hold')??0),times=Number(p.values.get('times')??1);
  if(!Number.isFinite(hold)||hold<0)throw new CliError('USAGE','--hold em milissegundos (0 ou mais).');
  if(!Number.isInteger(times)||times<1)throw new CliError('USAGE','--times: 1 ou mais.');
  const s=await resolveSession(p.values.get('id'));
  if(p.flags.has('down')||p.flags.has('up')){
    const mode=p.flags.has('down')?'down':'up';
    const r=await callSession<{key:string;hold:string}>(s,'POST','/act',{type:'key',key,hold:mode});
    return {exit:0,data:{ok:true,action:'agent.key',session:s.id,...r},
      text:mode==='down'?`Tecla ${r.key} apertada e segurada (solte com --up)`:`Tecla ${r.key} solta`};
  }
  const r=await callSession<{key:string;times:number;hold:number}>(s,'POST','/act',{type:'key',key,hold,times});
  return {exit:0,data:{ok:true,action:'agent.key',session:s.id,...r},
    text:`Tecla ${r.key}${r.times>1?' ×'+r.times:''}${r.hold?` (segurou ${r.hold} ms)`:''}`};
}

async function clickAgent(p:Parsed){
  const s=await resolveSession(p.values.get('id'));
  const at=p.values.get('at'),world=p.values.get('world'),text=p.values.get('text');
  const body:Record<string,unknown>={type:'click',button:p.values.get('button')??'left'};
  let alvo='';
  if(at){const pt=xy(at,'--at');body.x=pt.x;body.y=pt.y;alvo=`(${pt.x},${pt.y})`;}
  else if(world){const pt=xy(world,'--world');body.world=pt;alvo=`mundo (${pt.x},${pt.y})`;}
  else if(text){body.text=text;alvo=`"${text}" (pelo nome na tela)`;}
  else throw new CliError('USAGE','Diga onde clicar: --at x,y, --world x,y ou --text "Rótulo do botão".');
  const r=await callSession<{x?:number;y?:number;button?:string;text?:string}>(s,'POST','/act',body);
  return {exit:0,data:{ok:true,action:'agent.click',session:s.id,...r},
    text:r.text?`Clique em ${alvo}`:`Clique em ${alvo} (botão ${r.button??'left'})`};
}

async function dragAgent(words:string[],p:Parsed){
  const [fromRaw,toRaw]=words;
  if(!fromRaw||!toRaw)throw new CliError('USAGE','Diga de onde para onde: freedom agent drag 100,200 300,200 [--steps 10] [--hold 80]');
  const from=xy(fromRaw,'origem'),to=xy(toRaw,'destino');
  const s=await resolveSession(p.values.get('id'));
  const body:Record<string,unknown>={type:'drag',from,to};
  if(p.values.get('steps'))body.steps=Number(p.values.get('steps'));
  if(p.values.get('hold'))body.hold=Number(p.values.get('hold'));
  const r=await callSession<{from:{x:number;y:number};to:{x:number;y:number};steps:number}>(s,'POST','/act',body);
  return {exit:0,data:{ok:true,action:'agent.drag',session:s.id,...r},
    text:`Arrasto de (${r.from.x},${r.from.y}) até (${r.to.x},${r.to.y}) em ${r.steps} passos`};
}

async function wheelAgent(words:string[],p:Parsed){
  const dy=Number(words[0]);
  if(!words[0]||!Number.isFinite(dy))throw new CliError('USAGE','Diga quanto rolar: freedom agent wheel -240 [--at x,y]');
  const s=await resolveSession(p.values.get('id'));
  const body:Record<string,unknown>={type:'wheel',dy};
  if(p.values.get('at')){const pt=xy(p.values.get('at')!, '--at');body.x=pt.x;body.y=pt.y;}
  const r=await callSession<{dy:number}>(s,'POST','/act',body);
  return {exit:0,data:{ok:true,action:'agent.wheel',session:s.id,...r},text:`Roda: ${r.dy}`};
}

async function tapAgent(words:string[],p:Parsed){
  const raw=words[0];
  if(!raw)throw new CliError('USAGE','Diga onde tocar: freedom agent tap 640,360');
  const pt=xy(raw,'toque');
  const s=await resolveSession(p.values.get('id'));
  const r=await callSession<{x:number;y:number;touch:boolean}>(s,'POST','/act',{type:'tap',x:pt.x,y:pt.y});
  return {exit:0,data:{ok:true,action:'agent.tap',session:s.id,...r},
    text:`Toque em (${r.x},${r.y})${r.touch?'':' — sessão sem toque: feito com clique'}`};
}

async function waitAgent(p:Parsed){
  const cond=p.values.get('for');
  if(!cond)throw new CliError('USAGE','Diga o que esperar: --for ready|title|playing|dialog|no-dialog|text:<trecho>|notext:<trecho>|sel:<css>|log>=N');
  const timeout=Number(p.values.get('timeout')??15000);
  if(!Number.isFinite(timeout)||timeout<0)throw new CliError('USAGE','--timeout em milissegundos.');
  const s=await resolveSession(p.values.get('id'));
  /* A espera pode durar mais que o prazo normal de uma chamada: o cliente tem de esperar a
     resposta da sessão um pouco além do próprio --timeout, senão uma espera longa e legítima
     (a ilha abrindo, por exemplo) aparecia como "sessão não respondeu" em vez de TIMEOUT. */
  const r=await callSession<{for:string;met:boolean;waitedMs:number}>(s,'POST','/wait',{for:cond,timeoutMs:timeout},
    Math.min(timeout,120000)+8000);
  if(!r.met){
    let hint='';
    try{const d=await diagnoseBundle(s,join(agentHome(),'diag',`${Date.now()}-timeout`),`espera "${cond}" não aconteceu`);hint=`\n  Diagnóstico salvo em ${d.dir}`;}catch{/* melhor esforço */}
    throw new CliError('TIMEOUT',`Esperou "${cond}" por ${r.waitedMs} ms e não aconteceu.${hint}`);
  }
  return {exit:0,data:{ok:true,action:'agent.wait',session:s.id,...r},text:`Aconteceu: ${cond} (${r.waitedMs} ms)`};
}

/** Fase 4: salva um pacote de diagnóstico (inspeção completa, medição curta, log, foto). */
async function diagnoseBundle(s:Session,dir:string,reason:string){
  mkdirSync(dir,{recursive:true});
  const inspect=await callSession<Record<string,unknown>>(s,'GET','/inspect');
  let perf:Record<string,unknown>={};try{perf=await callSession<Record<string,unknown>>(s,'POST','/perf',{seconds:1});}catch{/* página ocupada */}
  let status:Record<string,unknown>={};try{status=await callSession<Record<string,unknown>>(s,'GET','/status');}catch{/* idem */}
  let runLog='';try{runLog=(await callSession<{jsonl?:string}>(s,'GET','/runlog')).jsonl??'';}catch{/* idem */}
  const screen=join(dir,'screen.png');
  let shot=true;try{await callSession(s,'POST','/screenshot',{out:screen});}catch{shot=false;}
  const bundle={at:new Date().toISOString(),reason,kind:'freedom-agent-diagnose',version:1,
    session:{id:s.id,project:s.projectRel,seed:s.seed??null,deterministic:s.deterministic===true,mode:s.mode,viewport:s.viewport},
    inspect,perf,status,runLogTail:runLog.split('\n').filter(Boolean).slice(-20),screen:shot?'screen.png':null};
  writeFileSync(join(dir,'diagnose.json'),JSON.stringify(bundle,null,2)+'\n','utf8');
  return {dir,files:shot?['diagnose.json','screen.png']:['diagnose.json']};
}

async function diagnoseAgent(p:Parsed){
  const out=p.values.get('out');
  const dir=out?resolve(process.cwd(),out):join(agentHome(),'diag',`${Date.now()}-manual`);
  const s=await resolveSession(p.values.get('id'));
  const r=await diagnoseBundle(s,dir,'diagnóstico pedido');
  return {exit:0,data:{ok:true,action:'agent.diagnose',session:s.id,...r},
    text:`Diagnóstico salvo em ${r.dir}: ${r.files.join(', ')}`};
}

/** Fase 4: mede FPS, tempos de quadro e o trabalho do motor por alguns segundos. */
async function perfAgent(p:Parsed){
  const seconds=Number(p.values.get('seconds')??3);
  if(!Number.isFinite(seconds)||seconds<=0)throw new CliError('USAGE','--seconds em segundos (ex.: 3).');
  const s=await resolveSession(p.values.get('id'));
  const raw=await callSession<{bootMs:number|null;software:boolean;mode:string;viewport:{width:number;height:number};
    seconds:number;frames:number;fps:number;frameMs:{avg:number;p50:number;p95:number;p99:number;max:number};
    longFrames:number;counters:{before:Record<string,number>|null;after:Record<string,number>|null};
    canvases:number;heap:number|null;renderer:string}>(s,'POST','/perf',{seconds});
  const before=raw.counters?.before??{},after=raw.counters?.after??{};
  const perSecond:Record<string,number>={};
  for(const k of ['draws','repaints','signatureChars','charactersListed','worldListings','worldItems','marksListed','spritesTouched','propsScanned','groundPainted','groundWaterPainted','simCopies','treesScanned','fruitSlots','pathCalls','pathCells'])
    if(typeof after[k]==='number'&&typeof before[k]==='number')perSecond[k]=Math.round(((after[k]-before[k])/raw.seconds)*10)/10;
  const out=p.values.get('out');
  const data={ok:true,action:'agent.perf',session:s.id,project:s.projectRel,mode:raw.mode,software:raw.software,
    renderer:raw.renderer,viewport:raw.viewport,bootMs:raw.bootMs,seconds:raw.seconds,frames:raw.frames,
    fps:Math.round(raw.fps*10)/10,
    frameMs:Object.fromEntries(Object.entries(raw.frameMs).map(([k,v])=>[k,Math.round(v*100)/100])),
    longFrames:raw.longFrames,perSecond,canvases:raw.canvases,heap:raw.heap,
    note:raw.software?'Desenho por software (headless): referência, não é medida de GPU real.':'Janela visível.'};
  if(out)writeFileSync(resolve(process.cwd(),out),JSON.stringify(data,null,2)+'\n','utf8');
  return {exit:0,data,text:[
    `Desempenho em ${s.projectRel} por ${raw.seconds}s (${raw.mode}${raw.software?', desenho por software':''} · ${raw.renderer})`,
    `FPS ${Math.round(raw.fps*10)/10} · quadro média ${raw.frameMs.avg.toFixed(1)} ms · p50 ${raw.frameMs.p50.toFixed(1)} · p95 ${raw.frameMs.p95.toFixed(1)} · p99 ${raw.frameMs.p99.toFixed(1)} · pior ${raw.frameMs.max.toFixed(1)} ms`,
    `Quadros longos (>50 ms): ${raw.longFrames} de ${raw.frames} · boot ${raw.bootMs??'?'} ms · canvas ${raw.canvases} px · pilha ${raw.heap?Math.round(raw.heap/1048576)+' MB':'?'}`,
    `Trabalho por segundo: ${Object.entries(perSecond).slice(0,8).map(([k,v])=>k+'='+v).join(' ')||'(contadores não publicados)'}`,
    raw.software?'Em headless o desenho é por software: números de referência, não são benchmark de GPU real.':'',
    ...(out?[`Salvo em: ${resolve(process.cwd(),out)}`]:[]),
  ].filter(Boolean).join('\n')};
}

/** Fase 4: QA visual — foto atual contra a baseline aprovada, com tolerância explícita.
 *  Baseline que falta é criada (e dito), nunca aprovada escondida; --update troca a baseline. */
async function visualAgent(p:Parsed){
  const name=p.values.get('name'),dir=p.values.get('dir');
  if(!name||!dir)throw new CliError('USAGE','Diga o nome e a pasta: freedom agent visual --name <nome> --dir <pasta> [--update] [--tolerance 0.002] [--threshold 32]');
  const safe=name.replace(/[^A-Za-z0-9._-]+/g,'-');
  const folder=resolve(process.cwd(),dir);
  mkdirSync(folder,{recursive:true});
  const s=await resolveSession(p.values.get('id'));
  const baselinePath=join(folder,safe+'.png'),actualPath=join(folder,safe+'.actual.png'),diffPath=join(folder,safe+'.diff.png');
  await callSession<{path:string;bytes:number}>(s,'POST','/screenshot',{out:actualPath});
  const tolerance=Number(p.values.get('tolerance')??0.002),threshold=Number(p.values.get('threshold')??32);
  if(!Number.isFinite(tolerance)||tolerance<0||tolerance>1)throw new CliError('USAGE','--tolerance entre 0 e 1 (fração de pixels, ex.: 0.002).');
  if(!Number.isFinite(threshold)||threshold<0||threshold>255)throw new CliError('USAGE','--threshold entre 0 e 255 (variação de cor por canal).');
  const update=p.flags.has('update');
  const base={ok:true as const,action:'agent.visual',name:safe,dir:folder,session:s.id,tolerance,threshold,
    baseline:baselinePath,actual:actualPath,seed:s.seed??null,deterministic:s.deterministic===true,
    renderer:s.software?'software':'gpu',viewport:s.viewport};
  const existed=existsSync(baselinePath);
  if(!existed||update){
    copyFileSync(actualPath,baselinePath);
    const data={...base,match:true,created:!existed,updated:update,baselineApproved:false};
    return {exit:0,data,text:`Baseline ${existed?'atualizada':'criada'} em ${baselinePath} — ainda não foi comparada. Confira a imagem; --update troca a baseline de propósito.`};
  }
  const cmp=comparePng(decodePng(readFileSync(baselinePath)),decodePng(readFileSync(actualPath)),threshold);
  writeFileSync(diffPath,encodePng(cmp.diff??decodePng(readFileSync(actualPath))));
  const match=cmp.sameSize&&cmp.ratio<=tolerance;
  const data={...base,match,ratio:Math.round(cmp.ratio*100000)/100000,different:cmp.different,total:cmp.total,
    sameSize:cmp.sameSize,diff:diffPath,width:cmp.width,height:cmp.height};
  const out=p.values.get('out');
  if(out)writeFileSync(resolve(process.cwd(),out),JSON.stringify(data,null,2)+'\n','utf8');
  if(!match){
    let note='';
    try{const d=await diagnoseBundle(s,join(agentHome(),'diag',`${Date.now()}-visual`),`diferença visual em ${safe}`);note=`\n  Diagnóstico salvo em ${d.dir}`;}catch{/* melhor esforço */}
    return {exit:EXIT.VISUAL_DIFF,data,text:`Diferente: ${(cmp.ratio*100).toFixed(3)}% dos pixels (${cmp.different} de ${cmp.total}) — acima da tolerância ${(tolerance*100).toFixed(3)}%.\n  baseline:  ${baselinePath}\n  atual:     ${actualPath}\n  diferença: ${diffPath}${note}`};
  }
  return {exit:0,data,text:`Igual o bastante: ${(cmp.ratio*100).toFixed(3)}% dos pixels diferem (${cmp.different} de ${cmp.total}), tolerância ${(tolerance*100).toFixed(3)}%.\n  diferença: ${diffPath}`};
}

/** Fase 3: avança o tempo do jogo em turnos explícitos (sessão com --deterministic). */
async function stepAgent(words:string[],p:Parsed){
  const ticks=Number(words[0]??1);
  if(!Number.isInteger(ticks)||ticks<1)throw new CliError('USAGE','Diga quantos turnos: freedom agent step 10');
  const s=await resolveSession(p.values.get('id'));
  /* Muitos turnos num mapa grande levam tempo: o cliente espera mais que o prazo padrão. */
  const r=await callSession<{ticks:number;hash:string|null;checkpoint:number}>(s,'POST','/step',{ticks},120000);
  return {exit:0,data:{ok:true,action:'agent.step',session:s.id,...r},
    text:`Passou ${r.ticks} turno(s) · hash ${r.hash??'?'} · checkpoint ${r.checkpoint}`};
}

type ReplayManifest={version?:number;kind?:string;project?:string;seed?:number|null;deterministic?:boolean;
  viewport?:{width:number;height:number};
  actions?:{at?:number;type:string;[key:string]:unknown}[];
  checkpoints?:{after:number;hash:string|null;ticks?:number}[]};

/** Fase 3: repete uma gravação (sessão nova, mesma semente e modo de teste), ação por ação,
 *  e compara o hash do estado em cada checkpoint. Diferença vira divergência, não silêncio. */
async function replayAgent(words:string[],p:Parsed){
  const target=words[0];
  if(!target)throw new CliError('USAGE','Diga a gravação: freedom agent replay <pasta-ou-manifest.json>');
  const abs=resolve(process.cwd(),target);
  const manifestPath=abs.toLowerCase().endsWith('.json')?abs:join(abs,'manifest.json');
  if(!existsSync(manifestPath))throw new CliError('PROJECT_NOT_FOUND',`Gravação não encontrada: ${manifestPath}`);
  let m:ReplayManifest;
  try{m=JSON.parse(readFileSync(manifestPath,'utf8')) as ReplayManifest;}
  catch(e){throw new CliError('USAGE','O manifest não é JSON válido: '+String(e));}
  if(m.kind!=='freedom-agent-recording'||!Array.isArray(m.actions))
    throw new CliError('USAGE','Esse arquivo não é um manifest de gravação do agente.');
  if(!m.deterministic)
    throw new CliError('USAGE','A gravação não foi feita em modo de teste (start --deterministic): sem isso o tempo anda pelo relógio e o estado não é comparável. Grave de novo assim.');
  const values=new Map<string,string>([
    ['project',resolve(ROOT,m.project??'')],
    ['seed',String(m.seed??1)],
  ]);
  if(m.viewport?.width&&m.viewport?.height)values.set('viewport',`${m.viewport.width}x${m.viewport.height}`);
  const started=await startAgent({words:[],flags:new Set<string>(['deterministic']),values});
  const id=(started.data as {session?:{id?:string}}).session?.id??'';
  const s=readSession(id);
  if(!s)throw new CliError('START_FAILED','A sessão do replay abriu mas não foi encontrada.');
  const cps=new Map<number,{hash:string|null}>();
  for(const c of m.checkpoints??[])cps.set(c.after,{hash:c.hash??null});
  const results:{index:number;type:string;match?:boolean;recorded?:string|null;replay?:string|null}[]=[];
  let divergences=0;
  try{
    for(let i=0;i<m.actions.length;i++){
      const a=m.actions[i];
      let checked:string|null|undefined;
      if(a.type==='step'){
        const r=await callSession<{hash:string|null}>(s,'POST','/step',{ticks:Number(a.ticks??1)});
        checked=r.hash??null;
      }else if(a.type==='key'){
        const body:Record<string,unknown>={type:'key',key:a.key};
        if(a.hold==='down'||a.hold==='up')body.hold=a.hold;
        else{body.times=a.times??1;body.hold=a.hold??0;}
        await callSession(s,'POST','/act',body);
      }else if(a.type==='click'){
        if(typeof a.text==='string'&&a.text)await callSession(s,'POST','/act',{type:'click',text:a.text});
        else await callSession(s,'POST','/act',{type:'click',x:a.x,y:a.y,button:a.button??'left'});
      }else if(a.type==='drag'||a.type==='wheel'||a.type==='tap'){
        await callSession(s,'POST','/act',{type:a.type,from:a.from,to:a.to,steps:a.steps,hold:a.hold,dy:a.dy,x:a.x,y:a.y});
      }else if(a.type==='wait'){
        const r=await callSession<{met?:boolean}>(s,'POST','/wait',{for:a.for,timeoutMs:a.timeoutMs??15000});
        if(r.met===false)throw new CliError('TIMEOUT',`No replay, a espera "${String(a.for)}" não aconteceu.`);
      }else{
        results.push({index:i,type:String(a.type)});
        continue;
      }
      const wants=cps.get(i+1);
      if(wants&&a.type==='step'){
        const match=(wants.hash??null)===(checked??null);
        if(!match)divergences++;
        results.push({index:i,type:'step',match,recorded:wants.hash??null,replay:checked??null});
      }else results.push({index:i,type:String(a.type)});
    }
  }finally{
    try{await stopAgent({words:[],flags:new Set<string>(),values:new Map<string,string>([['id',s.id]])});}catch{/* já fechou */}
  }
  const compared=results.filter(r=>r.match!==undefined);
  const matched=compared.filter(r=>r.match).length;
  const data={ok:divergences===0,action:'agent.replay',manifest:manifestPath,project:m.project??null,session:s.id,
    total:m.actions.length,compared:compared.length,matched,divergences,results};
  const text=[
    `Replay de ${m.actions.length} ação(ões) em ${m.project??'?'} (semente ${m.seed??1})`,
    compared.length?`Checkpoints comparados: ${compared.length} · iguais: ${matched} · diferentes: ${divergences}`
      :'Sem checkpoints para comparar (grave com --deterministic e dê passos com agent step).',
    ...compared.slice(0,8).map((r,j)=>`  #${j+1} ${r.match?'igual  ':'DIFERE '} gravado ${r.recorded??'?'} · replay ${r.replay??'?'}`),
  ].join('\n');
  return {exit:divergences===0?EXIT.OK:EXIT.REPLAY_DIFF,data,text};
}


const compact=(data:unknown)=>JSON.stringify(data,null,2);
function limitOf(p:Parsed,fallback=20){const n=Number(p.values.get('limit')??fallback);if(!Number.isFinite(n)||n<1)throw new CliError('USAGE','--limit pede número positivo.');return Math.min(200,Math.floor(n));}
async function knowledge(){return import('./agent/knowledge.ts');}
async function contextCommand(words:string[],p:Parsed){
  const query=words.join(' ');if(!query)throw new CliError('USAGE','Use: freedom context <termo>');
  const k=await knowledge(),index=await k.buildIndex(ROOT,{full:p.flags.has('full')});
  let data=k.contextOf(index,query,limitOf(p));
  const tokens=Number(p.values.get('tokens')||0);
  if(tokens>0){while(data.results.length>1&&k.estimateTokens(JSON.stringify(data).length)>tokens)data={...data,results:data.results.slice(0,-1)};}
  return {exit:0,data:{ok:true,action:'context',...data},text:data.results.map(r=>`${r.path} (${r.estimatedTokens} tok est.) ${r.responsibility||''}`).join('\n')};
}
async function codeCommand(words:string[],p:Parsed){
  const [sub,...rest]=words,target=rest.join(' '),k=await knowledge(),index=await k.buildIndex(ROOT,{full:p.flags.has('full')});
  if(sub==='index'){const data={ok:true,action:'code.index',files:index.files.length,reparsed:index.reparsed,reused:index.reused,removed:index.removed,builtAt:index.builtAt,...k.measureRepo(ROOT,index)};return {exit:0,data,text:`Índice: ${data.files} arquivos, ${data.reparsed} reparseados, ${data.reused} reusados, ${data.removed} removidos.`};}
  if(!sub||!target)throw new CliError('USAGE','Use: freedom code find|read|references|impact <símbolo>, code outline <arquivo> ou code index');
  try{
    const data=sub==='find'?{ok:true,action:'code.find',results:k.findSymbols(index,target)}
      :sub==='read'?{ok:true,action:'code.read',results:k.readSymbol(ROOT,index,target,Number(p.values.get('chars')||12000))}
      :sub==='references'?{ok:true,action:'code.references',...k.references(ROOT,index,target,limitOf(p,60))}
      :sub==='impact'?{ok:true,action:'code.impact',...k.impact(ROOT,index,target)}
      :sub==='outline'?{ok:true,action:'code.outline',...k.outline(index,target)}:null;
    if(!data)throw new CliError('USAGE','Use: freedom code find|read|references|impact|outline|index');
    return {exit:0,data,text:compact(data)};
  }catch(e){if(e instanceof CliError)throw e;throw new CliError('NOT_FOUND',e instanceof Error?e.message:String(e));}
}
async function queryCommand(words:string[],p:Parsed){
  const [kind,id]=words,project=p.values.get('project');
  if(!kind||!project)throw new CliError('USAGE','Use: freedom query <coleção> [id] --project <arquivo>');
  const filters:Record<string,string>={};
  for(const key of ['category','milestone','trait','requires'])if(p.values.has(key))filters[key]=p.values.get(key)!;
  for(const pair of (p.values.get('where')||'').split('\n').filter(Boolean)){const i=pair.indexOf('=');if(i<1)throw new CliError('USAGE','--where campo=valor');filters[pair.slice(0,i)]=pair.slice(i+1);}
  const k=await knowledge();
  try{const data={ok:true,action:'query',...k.queryProject(k.loadProject(resolve(process.cwd(),project),p.values.get('progression')?resolve(process.cwd(),p.values.get('progression')!):undefined),kind,id,filters,limitOf(p,30))};
    return {exit:0,data,text:compact(data)};}
  catch(e){throw new CliError('INVALID_PROJECT',e instanceof Error?e.message:String(e));}
}
async function editCommand(words:string[],p:Parsed){
  const project=p.values.get('project');if(!project)throw new CliError('USAGE','Informe --project <arquivo>.');
  const k=await knowledge(),file=resolve(process.cwd(),project);
  try{
    if(words[0]==='undo'){const data=k.undoEdit(file);return {exit:0,data,text:`Edição desfeita em ${data.file}.`};}
    const [kind,id]=words,set=p.values.get('set');
    if(!kind||!id||!set)throw new CliError('USAGE','Use: freedom edit <coleção> <id> --project <arquivo> --set campo=valor [--apply]');
    const assignments=set.split('\n').flatMap(x=>k.parseAssignments(x));
    const data=k.editProject(file,kind,id,assignments,{apply:p.flags.has('apply')&&!p.flags.has('dry-run'),progressionFile:p.values.get('progression')?resolve(process.cwd(),p.values.get('progression')!):undefined,expectHash:p.values.get('expect-hash')});
    return {exit:0,data,text:compact(data)};
  }catch(e){throw new CliError('INVALID_PROJECT',e instanceof Error?e.message:String(e));}
}
const TEST_DOMAINS:Record<string,string[]>={fishing:['fishing','fish'],construction:['construction','build'],inventory:['inventory','storage','bag'],relationships:['friendship','relationship','social','bond'],visitors:['visitor','visit'],save:['save','autosave'],performance:['perf','performance','ground-lod','benchmark'],first:['first-steps'],steps:['first-steps'],'first-steps':['first-steps'],notifications:['notification'],progression:['milestone','jornada','progression'],dialogue:['dialogue'],economy:['economy','market','storage'],climate:['weather','storm'],animals:['animal','farm'],ui:['ui','hud','screen','menu']};
async function testCommand(words:string[],p:Parsed){
  const domain=words.join('-')||'affected',k=await knowledge(),index=await k.buildIndex(ROOT);
  const all=index.files.filter(f=>f.path.startsWith('tests/')&&f.path.endsWith('.test.ts')).map(f=>f.path);
  let selected:string[]=[];
  if(domain==='all')selected=all;
  else if(domain==='affected'){
    const explicit=(p.values.get('files')||'').split(',').map(x=>x.trim()).filter(Boolean);
    let changed=explicit;
    if(!changed.length){const git=spawnSync('git',['status','--porcelain'],{cwd:ROOT,encoding:'utf8'});changed=(git.stdout||'').split('\n').map(l=>l.slice(3).trim()).filter(Boolean);}
    const changedSet=new Set(changed);
    selected=all.filter(t=>changedSet.has(t)||index.files.find(f=>f.path===t)?.imports.some(i=>changedSet.has(k.resolveImport(t,i.from)||'')));
    if(!selected.length)selected=['tests/freedom-cli.test.ts'];
  }else{
    const needles=TEST_DOMAINS[domain]||[domain];
    selected=all.filter(t=>needles.some(n=>t.toLowerCase().includes(n)||index.files.find(f=>f.path===t)?.tests.some(x=>x.name.toLowerCase().includes(n))));
  }
  if(!selected.length)throw new CliError('NOT_FOUND',`Nenhum teste para: ${domain}`);
  const started=Date.now(),run=spawnSync(process.execPath,['--test',...selected],{cwd:ROOT,encoding:'utf8',timeout:600000,maxBuffer:8*1024*1024});
  const output=(run.stdout||'')+(run.stderr||''),tail=output.trim().split('\n').slice(-30).join('\n');
  const data={ok:run.status===0,action:'test',domain,selected,durationMs:Date.now()-started,exitCode:run.status,outputTail:tail};
  return {exit:run.status===0?0:1,data,text:`${selected.length} arquivo(s) de teste em ${data.durationMs} ms — ${run.status===0?'verde':'FALHOU'}\n${tail}`};
}
async function benchmarkCommand(p:Parsed){
  const k=await knowledge(),started=Date.now(),index=await k.buildIndex(ROOT,{full:p.flags.has('full')}),indexMs=Date.now()-started;
  const project=p.values.get('project')||'examples/demo/demo.freedom.json',file=resolve(process.cwd(),project);
  const timed=<T,>(fn:()=>T)=>{const t=Date.now(),value=fn();return {ms:Date.now()-t,bytes:JSON.stringify(value).length,estimatedTokens:k.estimateTokens(JSON.stringify(value).length),value};};
  const context=timed(()=>k.contextOf(index,'notificações',12));
  const validate=timed(()=>readProject(file).project.id);
  const query=timed(()=>k.queryProject(k.loadProject(file),'map',undefined,{},3));
  const data={ok:true,action:'benchmark',measuredAt:new Date().toISOString(),platform:`${process.platform}-${process.arch}`,node:process.version,
    repo:k.measureRepo(ROOT,index),index:{ms:indexMs,files:index.files.length,reparsed:index.reparsed,reused:index.reused},
    tasks:{context:{ms:context.ms,outputBytes:context.bytes,estimatedTokens:context.estimatedTokens},validateProject:{ms:validate.ms,project:validate.value},queryMap:{ms:query.ms,outputBytes:query.bytes,estimatedTokens:query.estimatedTokens}},
    memory:{rss:process.memoryUsage().rss,heapUsed:process.memoryUsage().heapUsed},note:'Tokens estimados por caracteres/4; navegador/GPU não medidos neste comando.'};
  return {exit:0,data,text:compact(data)};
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
        data:{ok:true,action:'help',version:CLI_VERSION,phases:{now:5,ready:['doctor','context','code','query','edit','test','benchmark','project validate','project inspect','agent start','agent inspect','agent screenshot','agent stop'],later:['MCP opcional (fase 11)','cenários visuais do jogo no repositório do jogo']}},
        text:HELP.trim()});
    if(cmd==='doctor')return done(await doctorCommand(p));
    if(cmd==='context')return done(await contextCommand(words,p));
    if(cmd==='code')return done(await codeCommand(words,p));
    if(cmd==='query')return done(await queryCommand(words,p));
    if(cmd==='edit')return done(await editCommand(words,p));
    if(cmd==='test')return done(await testCommand(words,p));
    if(cmd==='benchmark')return done(await benchmarkCommand(p));
    if(cmd==='project')return done(await projectCommand(words,p));
    if(cmd!=='agent')throw new CliError('USAGE',`Comando desconhecido: ${cmd} (veja freedom --help)`);
    const sub=words[0]??'';
    if(sub==='record')
      throw new CliError('NOT_YET','A gravação liga no start: freedom agent start --project <arq> --record <pasta> (vídeo, trace, eventos e manifest ao fechar).');
    if(sub==='test')
      return done(await testCommand(words.slice(1),p));
    if(sub==='step')return done(await stepAgent(words.slice(1),p));
    if(sub==='replay')return done(await replayAgent(words.slice(1),p));
    if(sub==='perf')return done(await perfAgent(p));
    if(sub==='visual')return done(await visualAgent(p));
    if(sub==='diagnose')return done(await diagnoseAgent(p));
    if(sub==='start')return done(await startAgent(p));
    if(sub==='status')return done(await statusAgent(p));
    if(sub==='inspect')return done(await inspectAgent(p));
    if(sub==='screenshot')return done(await screenshotAgent(p));
    if(sub==='key')return done(await keyAgent(words.slice(1),p));
    if(sub==='click')return done(await clickAgent(p));
    if(sub==='drag')return done(await dragAgent(words.slice(1),p));
    if(sub==='wheel')return done(await wheelAgent(words.slice(1),p));
    if(sub==='tap')return done(await tapAgent(words.slice(1),p));
    if(sub==='wait')return done(await waitAgent(p));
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



