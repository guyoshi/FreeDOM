/** Processo da sessão do agente (fase 1): sobe o servidor do jogo, abre o Chromium num
 *  contexto isolado, carrega o play.html com o projeto pedido e atende, só em 127.0.0.1 e
 *  com token, os pedidos de status, inspeção, foto e encerramento.
 *
 *  O que este processo NÃO tem: avaliação de código arbitrário, clique/tecla (fase 2),
 *  gravação (fase 3) nem ponte de controle embutida na página. A página do jogo não sabe
 *  que existe um agente; só publica os mesmos números de sempre (freedomPerf, freedomRunLog). */
import {spawn,type ChildProcess} from 'node:child_process';
import {createServer,type IncomingMessage,type ServerResponse} from 'node:http';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSession,saveSession,removeSession,sleep,type Session} from './session.ts';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..','..');
const MAX_ERRORS=30;

type State={ready:boolean;fatal?:string};
const state:State={ready:false};
const errors:string[]=[];
type Page={
  goto(url:string,opts?:{waitUntil?:string;timeout?:number}):Promise<unknown>;
  evaluate<R>(fn:(...args:never[])=>R|Promise<R>):Promise<R>;
  screenshot(opts:{path:string;fullPage?:boolean}):Promise<unknown>;
  on(event:'pageerror'|'console',listener:(arg:unknown)=>void):void;
};
let browser:{close():Promise<void>;version():string}|undefined;
let page:Page|undefined;
let vite:ChildProcess|undefined;
let session:Session;

function note(value:unknown){
  const text=typeof value==='string'?value:(value instanceof Error?value.message:String(value));
  errors.push(text.slice(0,400));
  if(errors.length>MAX_ERRORS)errors.splice(0,errors.length-MAX_ERRORS);
}

/** O que a inspeção lê na página (só leitura; roda dentro do Chromium). */
const INSPECT=()=>{
  const seen=(sel:string)=>!!document.querySelector(sel);
  const w=window as unknown as Record<string,unknown>;
  const msg=document.querySelector('#message');
  const perf=typeof w.freedomPerf==='function'?(w.freedomPerf as ()=>unknown)():null;
  let runLog:unknown=null;
  try{runLog=typeof w.freedomRunLog==='function'?(w.freedomRunLog as ()=>unknown)():null;}catch(e){runLog={error:String(e)};}
  const log=runLog as {summary?:unknown;entries?:unknown[]}|null;
  return {
    url:location.href,title:document.title,
    ready:typeof w.freedomPerf==='function'&&!seen('.game-loading'),
    loading:seen('.game-loading'),titleScreen:seen('.title-screen'),
    message:msg?String(msg.textContent||''):null,
    text:(document.body.innerText||'').slice(0,240),
    canvases:Array.from(document.querySelectorAll('canvas')).map(c=>({w:c.width,h:c.height})),
    exposed:{freedomPerf:typeof w.freedomPerf,freedomRunLog:typeof w.freedomRunLog,
      freedomRunLogJSONL:typeof w.freedomRunLogJSONL,freedomRunLogKey:typeof w.freedomRunLogKey},
    perf,
    runLog:log&&log.summary?{summary:log.summary,last:(log.entries??[]).slice(-3)}:runLog,
  };
};

async function startVite(){
  const viteJs=join(ROOT,'node_modules','vite','bin','vite.js');
  if(!existsSync(viteJs))throw Error('Vite não encontrado em node_modules (rode npm ci)');
  vite=spawn(process.execPath,[viteJs,'--host','127.0.0.1','--port',String(session.vitePort),'--strictPort'],
    {cwd:ROOT,stdio:'ignore',windowsHide:true});
  session.vitePid=vite.pid??0;
  saveSession(session);
  for(let i=0;i<120;i++){
    try{
      const r=await fetch(`http://127.0.0.1:${session.vitePort}/play.html`,{signal:AbortSignal.timeout(1000)});
      if(r.ok||r.status===304)return;
    }catch{/* ainda subindo */}
    await sleep(250);
  }
  throw Error('O servidor do jogo (Vite) não respondeu em 30 s');
}

async function startBrowser(){
  const {chromium}=await import('playwright-core');
  const args=['--autoplay-policy=no-user-gesture-required'];
  if(session.mode==='headless'||session.software)
    args.push('--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader');
  else args.push('--ignore-gpu-blocklist','--enable-gpu');
  if(process.platform==='linux')args.push('--no-sandbox');
  const launched=await chromium.launch({headless:session.mode==='headless',executablePath:session.chromium,args});
  browser=launched as unknown as {close():Promise<void>;version():string};
  /* Contexto novo = armazenamento de teste só dele: nenhum save nem preferência real é tocado. */
  const context=await (launched as unknown as {newContext(o:unknown):Promise<{newPage():Promise<Page>}>}).newContext({viewport:session.viewport});
  page=await context.newPage();
  page.on('pageerror',(e:unknown)=>note(e));
  page.on('console',(m:unknown)=>{
    const msg=m as {type():string;text():string};
    if(msg.type()==='error')note(msg.text());
  });
  await page.goto(session.url,{waitUntil:'load',timeout:90000});
  for(let i=0;i<240;i++){
    const ok=await page.evaluate(INSPECT).then(v=>v.ready).catch(()=>false);
    if(ok){state.ready=true;return;}
    await sleep(250);
  }
  const info=await page.evaluate(INSPECT).catch(()=>undefined);
  throw Error('O jogo não terminou de carregar em 60 s'+(info?` (texto na tela: ${String(info.text).slice(0,120)})`:''));
}

async function readBody(req:IncomingMessage):Promise<Record<string,unknown>>{
  const chunks:Buffer[]=[];
  for await (const c of req)chunks.push(c as Buffer);
  const text=Buffer.concat(chunks).toString('utf8');
  if(!text.trim())return {};
  try{return JSON.parse(text) as Record<string,unknown>;}catch{return {};}
}

const reply=(res:ServerResponse,status:number,body:unknown)=>{
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
  res.end(JSON.stringify(body,null,2));
};

async function shutdown(code=0){
  try{await browser?.close();}catch{/* já fechou */}
  if(session?.vitePid){try{process.kill(session.vitePid);}catch{/* já saiu */}}
  if(session)removeSession(session.id);
  process.exit(code);
}

function serve(){
  const server=createServer(async (req,res)=>{
    if(req.headers['x-freedom-token']!==session.token)
      return reply(res,403,{ok:false,error:{code:'BAD_TOKEN',message:'Token da sessão inválido.'}});
    const route=`${req.method} ${req.url??''}`;
    try{
      if(route==='GET /status'){
        const info=state.ready&&page?await page.evaluate(INSPECT).catch(()=>undefined):undefined;
        return reply(res,200,{ok:true,
          session:{id:session.id,project:session.projectRel,url:session.url,mode:session.mode,
            software:session.software,viewport:session.viewport,startedAt:session.startedAt,engineVersion:session.engineVersion},
          state:{ready:state.ready,fatal:state.fatal,titleScreen:info?.titleScreen,title:info?.title,url:info?.url},
          errors:{count:errors.length,last:errors.slice(-5)}});
      }
      if(route==='GET /inspect'){
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        const info=await page.evaluate(INSPECT);
        return reply(res,200,{ok:true,
          session:{id:session.id,project:session.projectRel,mode:session.mode,software:session.software,viewport:session.viewport},
          page:info,browser:{version:browser?.version?.()??'?',executable:session.chromium},errors:errors.slice(-10)});
      }
      if(route==='POST /screenshot'){
        const body=await readBody(req);
        const out=typeof body.out==='string'?body.out:'';
        if(!out||!page)return reply(res,400,{ok:false,error:{code:'USAGE',message:'Informe --out <arquivo.png>.'}});
        await page.screenshot({path:out,fullPage:false});
        return reply(res,200,{ok:true,path:out,bytes:statSync(out).size,at:new Date().toISOString()});
      }
      if(route==='POST /stop'){
        reply(res,200,{ok:true,stopping:true,id:session.id});
        setTimeout(()=>void shutdown(0),150);
        return;
      }
      return reply(res,404,{ok:false,error:{code:'UNKNOWN_ROUTE',message:`Rota desconhecida: ${route}`}});
    }catch(e){
      return reply(res,500,{ok:false,error:{code:'INTERNAL',message:e instanceof Error?e.message:String(e)}});
    }
  });
  server.listen(session.controlPort,'127.0.0.1');
}

async function main(){
  const arg=process.argv.indexOf('--session');
  const file=arg>=0?process.argv[arg+1]:'';
  if(!file)throw Error('Uso: daemon.ts --session <arquivo.json>');
  const raw=JSON.parse(readFileSync(file,'utf8')) as Session;
  if(raw?.version!==1)throw Error('Arquivo de sessão inválido');
  session=raw;
  process.on('SIGINT',()=>void shutdown(0));
  process.on('SIGTERM',()=>void shutdown(0));
  serve();
  try{
    await startVite();
    await startBrowser();
  }catch(e){
    state.fatal=e instanceof Error?e.message:String(e);
    note(state.fatal);
    /* Fica de pé por um tempo para o CLI conseguir ler o motivo. */
    setTimeout(()=>void shutdown(1),20000);
  }
}

void main().catch(e=>{note(e);void shutdown(1);});

