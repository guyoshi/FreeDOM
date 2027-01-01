/** Processo da sessão do agente (fase 1): sobe o servidor do jogo, abre o Chromium num
 *  contexto isolado, carrega o play.html com o projeto pedido e atende, só em 127.0.0.1 e
 *  com token, os pedidos de status, inspeção, foto e encerramento.
 *
 *  O que este processo NÃO tem: avaliação de código arbitrário, clique/tecla (fase 2),
 *  gravação (fase 3) nem ponte de controle embutida na página. A página do jogo não sabe
 *  que existe um agente; só publica os mesmos números de sempre (freedomPerf, freedomRunLog). */
import {spawn,type ChildProcess} from 'node:child_process';
import {createServer,type IncomingMessage,type Server,type ServerResponse} from 'node:http';
import {existsSync,mkdirSync,readFileSync,renameSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {removeSession,sleep,updateSession,validateSession,type Session} from './session.ts';
import {LIMITS,validateActBody,validateDevBody,validateInspectParams,validatePerfBody,validateStepBody,validateWaitBody} from './limits.ts';

/** Erro com código e status próprios, para a rota responder sem culpar o campo errado. */
export class DaemonError extends Error{
  readonly code:string;readonly status:number;
  constructor(code:string,status:number,message:string){super(message);this.code=code;this.status=status;}
}
const usage=(message:string)=>new DaemonError('USAGE',400,message);

/** Prazo por operação: página travada vira erro legível em vez de pendurar o daemon
 *  (nem o /stop responderia). A operação em si pode continuar na página; a sessão
 *  não morre por uma leitura travada. */
async function withTimeout<T>(work:Promise<T>,ms:number,label:string):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    return await Promise.race([work,new Promise<never>((_,fail)=>{
      timer=setTimeout(()=>fail(new DaemonError('TIMEOUT',504,
        `${label} não terminou em ${ms} ms (a página pode estar travada ou ocupada; a sessão continua de pé).`)),ms);
    })]);
  }finally{if(timer)clearTimeout(timer);}
}

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..','..');
const MAX_ERRORS=30;

type State={ready:boolean;fatal?:string};
const state:State={ready:false};
let bootMs:number|undefined;
const errors:string[]=[];
type MouseButton='left'|'right'|'middle';
interface Locator{count():Promise<number>;first():Locator;click(opts?:{timeout?:number;force?:boolean;button?:MouseButton}):Promise<void>}
interface Page{
  goto(url:string,opts?:{waitUntil?:string;timeout?:number}):Promise<unknown>;
  evaluate<R>(fn:()=>R|Promise<R>):Promise<R>;
  evaluate<R,A>(fn:(arg:A)=>R|Promise<R>,arg:A):Promise<R>;
  screenshot(opts:{path:string;fullPage?:boolean}):Promise<unknown>;
  on(event:'pageerror'|'console'|'requestfailed',listener:(arg:unknown)=>void):void;
  video?():{path():Promise<string>}|null;
  keyboard:{press(key:string):Promise<void>;down(key:string):Promise<void>;up(key:string):Promise<void>};
  mouse:{move(x:number,y:number,opts?:{steps?:number}):Promise<void>;down():Promise<void>;up():Promise<void>;
    click(x:number,y:number,opts?:{button?:MouseButton}):Promise<void>;wheel(dx:number,dy:number):Promise<void>};
  touchscreen:{tap(x:number,y:number):Promise<void>};
  getByRole(role:string,opts:{name:string;exact?:boolean}):Locator;
  getByText(text:string|RegExp,opts?:{exact?:boolean}):Locator;
  getByTestId(id:string):Locator;
}
interface Context{newPage():Promise<Page>;close():Promise<void>;
  tracing:{start(o:unknown):Promise<void>;stop(o:{path:string}):Promise<void>}}
let browser:{close():Promise<void>;version():string}|undefined;
let context:Context|undefined;
let page:Page|undefined;
let videoHandle:{path():Promise<string>}|null|undefined;
let vite:ChildProcess|undefined;
let controlServer:Server|undefined;
let session:Session;
/* Último contato autenticado: sessão esquecida sem ninguém falar com ela por muito
 * tempo se fecha sozinha em vez de ficar órfã para sempre (ver o temporizador no main). */
let lastContactMs=Date.now();
/* Linha do tempo da sessão (fase 3): ações de jogador, eventos do navegador e checkpoints
   de estado. Só para gravação/replay; nada é enviado para lugar nenhum. */
const startedAtMs=Date.now();
type RecordedAction={at:number;type:string;[key:string]:unknown};
const actions:RecordedAction[]=[];
const events:Record<string,unknown>[]=[];
const checkpoints:{at:number;ticks:number;hash:string|null;after:number}[]=[];
const recordEvent=(e:Record<string,unknown>)=>{
  events.push({at:Date.now()-startedAtMs,...e});
  if(events.length>600)events.splice(0,events.length-600);
};
const recordAction=(a:Record<string,unknown>)=>{
  const entry={at:Date.now()-startedAtMs,...a} as RecordedAction;
  actions.push(entry);
  recordEvent({kind:'action',...a});
  return entry;
};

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
  /* Sem recarga automática: um arquivo do motor mudando (esta IA, outra sessão) não pode
     derrubar a partida de quem está testando. O jogo servido é o mesmo (play.html + plugins). */
  const agentConfig=join(ROOT,'tools','agent','vite.agent.config.mjs');
  const configArgs=existsSync(agentConfig)?['--config',agentConfig]:[];
  vite=spawn(process.execPath,[viteJs,...configArgs,'--host','127.0.0.1','--port',String(session.vitePort),'--strictPort'],
    {cwd:ROOT,stdio:'ignore',windowsHide:true});
  session.vitePid=vite.pid??0;
  /* Atualização que relê o arquivo: não apaga o daemonPid que a CLI acabou de gravar. */
  updateSession(session.id,{vitePid:session.vitePid});
  let viteExit:string|undefined;
  vite.once('error',e=>{viteExit=`não nasceu: ${e.message}`;});
  vite.once('exit',(code,signal)=>{viteExit=`saiu (código ${code??'?'}, sinal ${signal??'nenhum'})`;});
  for(let i=0;i<120;i++){
    if(viteExit)
      throw Error(`O servidor do jogo (Vite) ${viteExit} antes de responder na porta ${session.vitePort} (a porta pode estar ocupada por outro programa).`);
    try{
      const r=await fetch(`http://127.0.0.1:${session.vitePort}/play.html`,{signal:AbortSignal.timeout(1000)});
      /* Identidade, não só status: quem responde tem de ser o play.html desta engine. */
      if((r.ok||r.status===304)&&(await r.text()).includes('packages/studio/player.ts'))return;
    }catch{/* ainda subindo */}
    await sleep(250);
  }
  /* Não respondeu: o filho é nosso e conhecido, então é encerrado aqui em vez de
     ficar vivo órfão segurando a porta. */
  try{vite.kill();}catch{/* já saiu */}
  throw Error(`O servidor do jogo (Vite) não respondeu como play.html desta engine em 30 s na porta ${session.vitePort}`);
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
  try{
  /* Contexto novo = armazenamento de teste só dele: nenhum save nem preferência real é tocado. */
  if(session.recordDir)mkdirSync(join(session.recordDir,'raw-video'),{recursive:true});
  const ctx=await (launched as unknown as {newContext(o:unknown):Promise<Context>}).newContext({
    viewport:session.viewport,hasTouch:session.touch===true,
    ...(session.recordDir?{recordVideo:{dir:join(session.recordDir,'raw-video'),size:session.viewport}}:{}),
  });
  context=ctx;
  if(session.recordDir)await ctx.tracing.start({screenshots:true,snapshots:true});
  page=await ctx.newPage();
  videoHandle=session.recordDir?page.video?.():undefined;
  page.on('pageerror',(e:unknown)=>{
    note(e);
    recordEvent({kind:'pageerror',text:(e instanceof Error?e.message:String(e)).slice(0,400)});
  });
  page.on('console',(m:unknown)=>{
    const msg=m as {type():string;text():string};
    if(msg.type()==='error')note(msg.text());
    recordEvent({kind:'console',level:msg.type(),text:msg.text().slice(0,400)});
  });
  page.on('requestfailed',(r:unknown)=>{
    const q=r as {url():string;failure():{errorText?:string}|null};
    recordEvent({kind:'requestfailed',url:q.url().slice(0,300),error:q.failure()?.errorText??''});
  });
  await page.goto(session.url,{waitUntil:'load',timeout:90000});
  /* A página mostra o motivo de um erro por poucos segundos (#message) e depois limpa: guarda a
     primeira mensagem que aparecer para a falha de carregamento dizer por que o jogo não abriu. */
  let flash='';
  for(let i=0;i<240;i++){
    const seen=await page.evaluate(INSPECT).catch(()=>undefined);
    if(seen?.message&&!flash)flash=String(seen.message).slice(0,240);
    if(seen?.ready){state.ready=true;if(bootMs===undefined)bootMs=Date.now()-startedAtMs;return;}
    await sleep(250);
  }
  const info=await page.evaluate(INSPECT).catch(()=>undefined),last=errors.at(-1);
  throw Error('O jogo não terminou de carregar em 60 s'
    +(info?` (texto na tela: ${String(info.text).slice(0,120)})`:'')
    +(flash?` (aviso da página: ${flash})`:'')
    +(last?` (último erro: ${last.slice(0,200)})`:''));
  }catch(e){
    /* Falha depois de o Chromium abrir não deixa navegador órfão: fecha contexto e
       navegador (com prazo) antes de propagar o erro. */
    try{await withTimeout(context?.close()??Promise.resolve(),5000,'fechar o contexto');}catch{/* já fechou ou travou */}
    try{await withTimeout(browser?.close()??Promise.resolve(),5000,'fechar o navegador');}catch{/* idem */}
    context=undefined;page=undefined;browser=undefined;videoHandle=undefined;
    throw e;
  }
}

/** Corpo JSON do pedido, com teto de tamanho e erro próprio: JSON inválido é USAGE
 *  dizendo isso (não vira {} para o erro seguinte culpar o campo que falta) e corpo
 *  gigante é recusado em vez de crescer até faltar memória. */
export async function readBody(req:IncomingMessage,maxBytes:number=LIMITS.bodyBytes):Promise<Record<string,unknown>>{
  const chunks:Buffer[]=[];
  let total=0;
  for await (const c of req){
    const chunk=c as Buffer;
    total+=chunk.length;
    if(total>maxBytes)
      throw new DaemonError('USAGE',413,`Corpo do pedido passou de ${maxBytes} bytes; recusado.`);
    chunks.push(chunk);
  }
  const text=Buffer.concat(chunks).toString('utf8');
  if(!text.trim())return {};
  let parsed:unknown;
  try{parsed=JSON.parse(text);}
  catch(e){throw usage(`Corpo do pedido não é JSON válido: ${e instanceof Error?e.message:String(e)}`);}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))
    throw usage('Corpo do pedido precisa ser um objeto JSON.');
  return parsed as Record<string,unknown>;
}

const reply=(res:ServerResponse,status:number,body:unknown)=>{
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
  res.end(JSON.stringify(body,null,2));
};

/** Converte um ponto do mapa (em tiles) para pixels do cliente, pela câmera que a página publica. */
async function screenOf(wx:number,wy:number):Promise<{x:number;y:number}>{
  return page!.evaluate(([x,y]:[number,number])=>{
    const f=(window as unknown as {freedomScreenOf?:(x:number,y:number)=>unknown}).freedomScreenOf;
    if(typeof f!=='function')throw Error('a página não publica freedomScreenOf (projeto sem o sim-view atual)');
    return f(x,y) as {x:number;y:number};
  },[wx,wy] as [number,number]);
}

/** Condições semânticas de espera (nada de dormir um tempo fixo no lugar de esperar). */
async function condition(cond:string):Promise<boolean>{
  if(!page)return false;
  return page.evaluate((c:string)=>{
    const seen=(s:string)=>!!document.querySelector(s);
    const w=window as unknown as Record<string,unknown>;
    const ready=typeof w.freedomPerf==='function'&&!seen('.game-loading');
    if(c==='ready')return ready;
    if(c==='title')return seen('.title-screen');
    if(c==='playing')return ready&&!seen('.title-screen');
    if(c==='dialog')return seen('dialog[open]');
    if(c==='no-dialog')return !seen('dialog[open]');
    if(c.startsWith('text:'))return (document.body.innerText||'').includes(c.slice(5));
    if(c.startsWith('notext:'))return !(document.body.innerText||'').includes(c.slice(7));
    if(c.startsWith('sel:'))return seen(c.slice(4));
    if(c.startsWith('log>=')){
      const n=Number(c.slice(5));
      const log=typeof w.freedomRunLog==='function'?(w.freedomRunLog as ()=>{summary?:{entries?:number}}|null)():null;
      return (log?.summary?.entries??0)>=n;
    }
    return false;
  },cond).catch(()=>false);/* página no meio de uma navegação: ainda não aconteceu */
}

/** Seções da inspeção do motor (view, world, ui, runLog) pelo registro somente leitura da página. */
async function inspection(only?:string[],limit=0,entity?:string){
  if(!page)return null;
  return page.evaluate((arg:{only?:string[];limit:number;entity?:string})=>{
    const f=(window as unknown as {freedomInspect?:(only?:string[],limit?:number,entity?:string)=>unknown}).freedomInspect;
    return typeof f==='function'?f(arg.only,arg.limit,arg.entity):null;
  },{only,limit,entity});
}

/** Fecha a gravação (fase 3): trace do navegador, vídeo WebM e manifest com a linha do tempo.
 *  O vídeo do navegador NÃO traz áudio; isso vai escrito no manifest, sem fingir o contrário. */
/** Mede o quadro por um tempo (fase 4): FPS, tempos de quadro p50/p95/p99, quadros longos
 *  (>50 ms), delta dos contadores de trabalho (freedomPerf), canvas, pilha e renderizador.
 *  Em headless o desenho é por software: os números valem como referência, não como GPU real. */
async function perfSample(seconds:number){
  return page!.evaluate(async(sec:number)=>{
    const w=window as unknown as Record<string,unknown>;
    const read=()=>typeof w.freedomPerf==='function'?(w.freedomPerf as ()=>Record<string,number>|null)():null;
    const before=read();
    const frames:number[]=[];
    await new Promise<void>(resolve=>{
      const t0=performance.now();
      const step=(t:number)=>{frames.push(t);if(t-t0<sec*1000)requestAnimationFrame(step);else resolve();};
      requestAnimationFrame(step);
    });
    const after=read();
    const d:number[]=[];for(let i=1;i<frames.length;i++)d.push(frames[i]-frames[i-1]);
    const s=d.slice().sort((a,b)=>a-b);
    const at=(q:number)=>s.length?s[Math.min(s.length-1,Math.floor(q*s.length))]:0;
    const span=frames.length?(frames[frames.length-1]-frames[0])/1000:0;
    let renderer='?';
    try{
      const gl=document.createElement('canvas').getContext('webgl');
      const info=gl&&gl.getExtension('WEBGL_debug_renderer_info');
      if(gl&&info)renderer=String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }catch{/* sem webgl */}
    return {seconds:sec,frames:frames.length,fps:span?(frames.length-1)/span:0,
      frameMs:{avg:d.length?d.reduce((a,c)=>a+c,0)/d.length:0,p50:at(.5),p95:at(.95),p99:at(.99),max:s.length?s[s.length-1]:0},
      longFrames:d.filter(v=>v>50).length,counters:{before,after},
      canvases:Array.from(document.querySelectorAll('canvas')).reduce((n,c)=>n+c.width*c.height,0),
      heap:(performance as unknown as {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize??null,
      renderer};
  },seconds);
}

async function finishRecording(){
  const dir=session?.recordDir;
  if(!dir)return null;
  const files:string[]=['manifest.json'];
  /* Manifest preliminar: se o processo for interrompido no meio, pelo menos os dados da
     sessão e a linha do tempo já estão em disco. O final sobrescreve com finalized:true. */
  try{
    writeFileSync(join(dir,'manifest.json'),JSON.stringify({version:1,kind:'freedom-agent-recording',finalized:false,
      project:session.projectRel,projectHash:session.projectHash,engineVersion:session.engineVersion,
      seeded:session.seed!==null&&session.seed!==undefined,seed:session.seed??null,deterministic:session.deterministic===true,
      actions,checkpoints,startedAt:session.startedAt},null,2)+'\n','utf8');
  }catch{/* o final ainda vai tentar */}
  try{writeFileSync(join(dir,'events.jsonl'),events.map(e=>JSON.stringify(e)).join('\n')+'\n','utf8');files.push('events.jsonl');}
  catch(e){note('events.jsonl: '+String(e));}
  try{if(context)await context.tracing.stop({path:join(dir,'trace.zip')});files.push('trace.zip');}
  catch(e){note('trace.zip: '+String(e));}
  try{await context?.close();}catch{/* já fechou */}
  let video:string|null=null;
  try{
    const raw=await videoHandle?.path();
    if(raw){renameSync(raw,join(dir,'video.webm'));video='video.webm';files.push('video.webm');}
  }catch(e){note('video: '+String(e));}
  const manifest={
    version:1,kind:'freedom-agent-recording',finalized:true,
    project:session.projectRel,projectHash:session.projectHash,engineVersion:session.engineVersion,
    url:session.url,viewport:session.viewport,mode:session.mode,software:session.software,chromium:session.chromium,
    seeded:session.seed!==null&&session.seed!==undefined,seed:session.seed??null,deterministic:session.deterministic===true,
    startedAt:session.startedAt,endedAt:new Date().toISOString(),
    actions,checkpoints:checkpoints.map((c,i)=>({...c,index:i})),
    errors:errors.slice(-50),events:{count:events.length},
    video,trace:files.includes('trace.zip')?'trace.zip':null,
    audio:{recorded:false,note:'O vídeo do navegador não captura áudio; os sons do jogo não entram no arquivo.'},
    determinism:{
      seededBy:'Game.random (packages/core/rng.ts, mulberry32) quando a sessão tem semente',
      unseeded:['weather.ts','lightning.ts','events.ts','title-screen.ts'],
      note:'O hash compara só o estado lógico (save), nunca imagem. Replay idêntico só com --deterministic (tempo andando por step).',
    },
    files,
  };
  try{writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n','utf8');}
  catch(e){note('manifest: '+String(e));}
  return {dir,files,actions:actions.length,checkpoints:checkpoints.length,video};
}

/** Espera um filho conhecido sair, com prazo. true = saiu (ou já tinha saído). */
function waitExit(child:ChildProcess|undefined,ms:number):Promise<boolean>{
  if(!child||child.exitCode!==null||child.signalCode!==null)return Promise.resolve(true);
  return new Promise(done=>{
    const timer=setTimeout(()=>done(false),ms);
    child.once('exit',()=>{clearTimeout(timer);done(true);});
  });
}

let shuttingDown:Promise<void>|undefined;
/** Fechamento idempotente (sinal + /stop + temporizador de falha podem chamar junto:
 *  só o primeiro roda) e com prazo por etapa, para navegador travado não prender o
 *  processo para sempre. O Vite é filho conhecido: encerra, espera e escala para
 *  SIGKILL se não sair. O arquivo de sessão só some no fim, depois dos filhos. */
function shutdown(code=0):Promise<void>{
  if(shuttingDown)return shuttingDown;
  shuttingDown=(async()=>{
    let recording:unknown=null;
    try{recording=await withTimeout(finishRecording(),30000,'fechar a gravação');}catch(e){note(e);}
    try{await withTimeout(browser?.close()??Promise.resolve(),10000,'fechar o navegador');}
    catch(e){note(e);}
    if(vite&&vite.exitCode===null&&vite.signalCode===null){
      try{vite.kill();}catch{/* já saiu */}
      if(!await waitExit(vite,3000)){
        try{vite.kill('SIGKILL');}catch{/* já saiu */}
        await waitExit(vite,2000);
      }
    }else if(!vite&&session?.vitePid){
      /* Sem o handle do filho (não deveria acontecer: quem sobe o Vite é este
         processo), o pid gravado é o que este processo mesmo escreveu ao subir. */
      try{process.kill(session.vitePid);}catch{/* já saiu */}
    }
    try{controlServer?.close();}catch{/* já fechou */}
    if(session)removeSession(session.id);
    if(recording)process.stdout.write(JSON.stringify({recording})+'\n');
    process.exit(code);
  })();
  return shuttingDown;
}

function serve(){
  const server=createServer(async (req,res)=>{
    if(req.headers['x-freedom-token']!==session.token)
      return reply(res,403,{ok:false,error:{code:'BAD_TOKEN',message:'Token recusado: o arquivo de sessão não combina com este daemon (sessão antiga, arquivo copiado ou porta tomada por outro programa).'}});
    lastContactMs=Date.now();
    const url=new URL(req.url??'/','http://127.0.0.1');
    const route=`${req.method} ${url.pathname}`;
    try{
      /* Vida barata, sem tocar na página: daemon ocupado continua respondendo, e a
         resposta traz os pids que o próprio daemon declara (identidade para o CLI
         só encerrar pid confirmado, nunca pid reciclado lido do arquivo). */
      if(route==='GET /ping'){
        return reply(res,200,{ok:true,pong:true,id:session.id,pid:process.pid,
          vitePid:vite?.pid??session.vitePid,ready:state.ready,fatal:state.fatal});
      }
      if(route==='GET /status'){
        /* A parte da página tem prazo curto: página travada não faz o daemon parecer
           morto; o status diz que a página não respondeu e o resto continua válido. */
        const info=state.ready&&page
          ?await withTimeout(page.evaluate(INSPECT),1500,'ler a página no status').catch(()=>undefined)
          :undefined;
        return reply(res,200,{ok:true,
          session:{id:session.id,project:session.projectRel,url:session.url,mode:session.mode,
            software:session.software,viewport:session.viewport,startedAt:session.startedAt,engineVersion:session.engineVersion},
          state:{ready:state.ready,fatal:state.fatal,pageResponsive:info!==undefined,
            titleScreen:info?.titleScreen,title:info?.title,url:info?.url},
          errors:{count:errors.length,last:errors.slice(-5)}});
      }
      if(route==='GET /inspect'){
        const params=validateInspectParams(url.searchParams);
        if(!params.ok)throw usage(params.error);
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        const info=await withTimeout(page.evaluate(INSPECT),20000,'inspecionar a página');
        const see=await withTimeout(inspection(params.value.sections,params.value.limit,params.value.entity),20000,'ler as seções da inspeção');
        return reply(res,200,{ok:true,
          session:{id:session.id,project:session.projectRel,mode:session.mode,software:session.software,viewport:session.viewport},
          page:info,inspection:see,
          browser:{version:browser?.version?.()??'?',executable:session.chromium},errors:errors.slice(-10)});
      }
      if(route==='POST /act'){
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        const rawBody=await readBody(req);
        /* Mesmas faixas da CLI: fora da faixa é USAGE, nunca grampeado em silêncio. */
        const checked=validateActBody(rawBody);
        if(!checked.ok)throw usage(checked.error);
        const body=checked.value;
        const type=String(body.type);
        const num=(v:unknown)=>Number(v);
        if(type==='key'){
          const key=String(body.key);
          if(body.hold==='down'||body.hold==='up'){
            if(body.hold==='down')await page.keyboard.down(key);else await page.keyboard.up(key);
            recordAction({type:'key',key,hold:body.hold});
            return reply(res,200,{ok:true,action:'key',key,hold:body.hold});
          }
          const times=num(body.times),hold=num(body.hold);
          for(let i=0;i<times;i++){
            if(hold>0){await page.keyboard.down(key);await sleep(hold);await page.keyboard.up(key);}
            else await page.keyboard.press(key);
          }
          recordAction({type:'key',key,times,hold});
          return reply(res,200,{ok:true,action:'key',key,times,hold});
        }
        if(type==='click'){
          if(typeof body.text==='string'&&body.text){
            const text=body.text;
            /* Nome do botão: primeiro o nome exato ("Sair" não pode cair em "Sair para o início"),
               depois um único botão que contenha o texto. Dois ou mais candidatos é ambiguidade:
               recusar com a lista é melhor do que clicar no botão errado e dizer que deu certo. */
            const pick=async():Promise<{loc?:Locator;ambiguous?:string[]}>=>{
              const exact=page!.getByRole('button',{name:text,exact:true});
              if(await exact.count()>0)return {loc:exact.first()};
              const byTest=page!.getByTestId(text);
              if(await byTest.count()>0)return {loc:byTest.first()};
              const named=page!.getByRole('button',{name:text});
              const many=await named.count();
              if(many>1){
                const names=await page!.evaluate((t:string)=>{
                  const list=Array.from(document.querySelectorAll<HTMLElement>('button,[role=button],[onclick],.title-btn,[data-testid]'))
                    .filter(e=>e.getClientRects().length>0);
                  return list.map(e=>((e.getAttribute('aria-label')??'').trim()||(e.innerText||'').trim()).replace(/\s+/g,' '))
                    .filter(n=>n&&n.toLowerCase().includes(t.toLowerCase())).slice(0,6);
                },text).catch(()=>[] as string[]);
                return {ambiguous:names.length?names:Array.from({length:many},(_,i)=>'botão '+(i+1))};
              }
              if(many===1)return {loc:named.first()};
              const byText=page!.getByText(text,{exact:true});
              if(await byText.count()>0)return {loc:byText.first()};
              const byAny=page!.getByText(text);
              if(await byAny.count()>0)return {loc:byAny.first()};
              return {};
            };
            const picked=await pick();
            if(picked.ambiguous)
              return reply(res,409,{ok:false,error:{code:'AMBIGUOUS',
                message:`"${text}" combina com ${picked.ambiguous.length} botões na tela (${picked.ambiguous.join(' · ')}). Use o nome inteiro ou clique por posição (agent click --at x,y).`}});
            const loc=picked.loc;
            if(!loc)return reply(res,404,{ok:false,error:{code:'NOT_FOUND',message:`Nenhum botão ou texto "${text}" na tela.`}});
            try{await loc.click({timeout:5000,button:body.button as MouseButton});}
            catch{
              /* Botão animando (título, cascata): o clique normal espera ele parar e desiste.
                 Com --force o Playwright clica no lugar do botão sem esperar a animação acabar. */
              let clicked=false;
              try{await loc.click({timeout:5000,force:true,button:body.button as MouseButton});clicked=true;}
              catch{/* último recurso abaixo: centro de um elemento visível com esse texto */}
              if(!clicked){
                /* O clique pode ter funcionado e o botão ter saído da tela no mesmo instante
                   (fim de janela, jogo começando): se ele sumiu, o clique valeu. */
                const restou=await loc.count().catch(()=>1);
                if(restou===0)clicked=true;
              }
              if(!clicked){
                const center=await page!.evaluate((t:string)=>{
                  const list=Array.from(document.querySelectorAll<HTMLElement>('button,[role=button],[onclick],.title-btn,[data-testid],a,span,div'));
                  const hit=list.find(e=>{
                    if(e.getClientRects().length===0)return false;
                    /* Nome do botão: o texto ou o nome acessível (botão só de ícone na tela). */
                    const own=(e.innerText||'').trim()||(e.getAttribute('aria-label')||'').trim()||(e.getAttribute('title')||'').trim();
                    return own===t||(own.length<=40&&own.includes(t)&&e.querySelector('button,[onclick],[role=button]')===null&&list.indexOf(e)<2000);
                  });
                  if(!hit)return null;
                  const r=hit.getBoundingClientRect();
                  return {x:r.left+r.width/2,y:r.top+r.height/2};
                },text).catch(()=>null);
                if(center&&Number.isFinite(center.x)&&Number.isFinite(center.y)){
                  await page!.mouse.click(center.x,center.y,{button:'left'});
                  clicked=true;
                }
              }
              if(!clicked)return reply(res,409,{ok:false,error:{code:'NOT_FOUND',message:`Achei "${text}" mas não deu para clicar.`}});
            }
            recordAction({type:'click',text,button:body.button});
            return reply(res,200,{ok:true,action:'click',text,button:body.button});
          }
          let x=num(body.x),y=num(body.y);
          if(body.world&&typeof body.world==='object'){
            const wpt=body.world as {x:number;y:number};
            const pt=await withTimeout(screenOf(num(wpt.x),num(wpt.y)),10000,'converter o ponto do mundo');
            x=pt.x;y=pt.y;
            if(!Number.isFinite(x)||!Number.isFinite(y))
              throw usage('A página converteu o ponto do mundo para coordenada inválida.');
          }
          const button=body.button as MouseButton;
          await page.mouse.click(x,y,{button});
          recordAction({type:'click',x:Math.round(x),y:Math.round(y),button});
          return reply(res,200,{ok:true,action:'click',x:Math.round(x),y:Math.round(y),button});
        }
        if(type==='drag'){
          const from=body.from as {x:number;y:number},to=body.to as {x:number;y:number};
          const steps=num(body.steps),hold=num(body.hold);/* zero explícito é zero */
          await page.mouse.move(from.x,from.y);
          await page.mouse.down();
          await sleep(hold);
          await page.mouse.move(to.x,to.y,{steps});
          await sleep(hold);
          await page.mouse.up();
          recordAction({type:'drag',from,to,steps,hold});
          return reply(res,200,{ok:true,action:'drag',from,to,steps,hold});
        }
        if(type==='wheel'){
          const dy=num(body.dy);
          if(body.x!==undefined)await page.mouse.move(num(body.x),num(body.y));
          await page.mouse.wheel(0,dy);
          recordAction({type:'wheel',dy,...(body.x!==undefined?{x:num(body.x),y:num(body.y)}:{})});
          return reply(res,200,{ok:true,action:'wheel',dy});
        }
        if(type==='tap'){
          const x=num(body.x),y=num(body.y);
          if(session.touch===true){await page.touchscreen.tap(x,y);recordAction({type:'tap',x,y});return reply(res,200,{ok:true,action:'tap',x,y,touch:true});}
          await page.mouse.click(x,y,{button:'left'});
          recordAction({type:'tap',x,y});
          return reply(res,200,{ok:true,action:'tap',x,y,touch:false,note:'sessão sem toque: feito com clique'});
        }
        throw usage(`Ação desconhecida: ${type}`);
      }
      if(route==='POST /perf'){
        const checked=validatePerfBody(await readBody(req));
        if(!checked.ok)throw usage(checked.error);
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        const seconds=checked.value.seconds;
        const sample=await withTimeout(perfSample(seconds),seconds*1000+15000,'medir o desempenho');
        return reply(res,200,{ok:true,bootMs:bootMs??null,software:session.software,mode:session.mode,
          viewport:session.viewport,...sample});
      }
      if(route==='GET /runlog'){
        const jsonl=page?await withTimeout(page.evaluate(()=>{
          const f=(window as unknown as {freedomRunLogJSONL?:()=>string}).freedomRunLogJSONL;
          return typeof f==='function'?String(f()):'';
        }),10000,'ler o log da partida').catch(()=>''):'';
        return reply(res,200,{ok:true,jsonl});
      }
      if(route==='POST /step'){
        const checked=validateStepBody(await readBody(req));
        if(!checked.ok)throw usage(checked.error);
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        const ticks=checked.value.ticks;
        /* Prazo derivado dos turnos pedidos, alinhado ao prazo do cliente na CLI. */
        const out=await withTimeout(page.evaluate(async(n:number)=>{
          const t=(window as unknown as {freedomTest?:{step(n:number):Promise<{ticks:number;hash:string|null}>}}).freedomTest;
          if(!t||typeof t.step!=='function')return {error:'NO_TEST_MODE'};
          return await t.step(n);
        },ticks),25000+ticks*60,'avançar os turnos');
        if('error' in out)
          return reply(res,409,{ok:false,error:{code:'NO_TEST_MODE',message:'A sessão não está em modo de teste: use agent start --deterministic (o jogo só anda em passos).'}});
        recordAction({type:'step',ticks:out.ticks});
        checkpoints.push({at:Date.now()-startedAtMs,ticks:out.ticks,hash:out.hash,after:actions.length});
        return reply(res,200,{ok:true,action:'step',ticks:out.ticks,hash:out.hash,checkpoint:checkpoints.length});
      }
      if(route==='POST /wait'){
        const checked=validateWaitBody(await readBody(req));
        if(!checked.ok)throw usage(checked.error);
        const cond=checked.value.for,timeoutMs=checked.value.timeoutMs;
        const started=Date.now();
        let met=false;
        while(Date.now()-started<timeoutMs){
          /* Uma navegação em curso (voltar ao título recarrega a página) faz a página sumir por
             um instante: isso não é falha da espera, é só continuar esperando. */
          if(await condition(cond).catch(()=>false)){met=true;break;}
          await sleep(120);
        }
        if(met)recordAction({type:'wait',for:cond,timeoutMs});
        return reply(res,200,{ok:true,for:cond,met,waitedMs:Date.now()-started});
      }
      if(route==='POST /screenshot'){
        const body=await readBody(req);
        const out=typeof body.out==='string'?body.out:'';
        if(!out)throw usage('Informe --out <arquivo.png>.');
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        await withTimeout(page.screenshot({path:out,fullPage:false}),30000,'tirar a foto');
        return reply(res,200,{ok:true,path:out,bytes:statSync(out).size,at:new Date().toISOString()});
      }
      /* Ajustes de teste da cena de teste (só numa sessão em modo de teste): importar a partida
         descartável, forçar céu/hora e mirar num morador — as mesmas funções do painel DEV. */
      if(route==='POST /dev'){
        const checked=validateDevBody(await readBody(req,4*1024*1024));
        if(!checked.ok)throw usage(checked.error);
        const {action,arg}=checked.value;
        if(!page)return reply(res,503,{ok:false,error:{code:'NOT_READY',message:'A página ainda não abriu.'}});
        const out=await withTimeout(page.evaluate(({action,arg}:{action:string;arg:unknown})=>{
          const d=(window as unknown as {freedomDev?:Record<string,(v:unknown)=>unknown>}).freedomDev;
          if(!d||typeof d[action]!=='function')return {error:'NO_DEV_BRIDGE'};
          return d[action](arg);
        },{action,arg}),30000,'aplicar o ajuste de teste');
        if(out&&typeof out==='object'&&'error' in (out as Record<string,unknown>)){
          const e=out as {error:string;message?:string};
          if(e.error==='NO_DEV_BRIDGE')
            return reply(res,409,{ok:false,error:{code:'NO_TEST_MODE',
              message:'A sessão não está em modo de teste: abra com agent start --deterministic para a cena poder importar partida, forçar o clima e mirar a câmera.'}});
          throw usage(e.message??`Ajuste de teste recusado (${e.error}).`);
        }
        recordAction({type:'dev',action});
        return reply(res,200,{ok:true,action:'dev',dev:action,result:out});
      }
      if(route==='POST /stop'){
        reply(res,200,{ok:true,stopping:true,id:session.id});
        setTimeout(()=>void shutdown(0),150);
        return;
      }
      return reply(res,404,{ok:false,error:{code:'UNKNOWN_ROUTE',message:`Rota desconhecida: ${route}`}});
    }catch(e){
      if(e instanceof DaemonError)
        return reply(res,e.status,{ok:false,error:{code:e.code,message:e.message}});
      return reply(res,500,{ok:false,error:{code:'INTERNAL',message:e instanceof Error?e.message:String(e)}});
    }
  });
  controlServer=server;
  /* Perder a corrida pela porta de controle é fatal legível, não processo mudo:
     escreve o motivo no log e sai, para a CLI falhar rápido em vez de esperar. */
  server.once('error',e=>{
    const code=(e as NodeJS.ErrnoException).code;
    process.stderr.write(`Daemon não conseguiu escutar na porta de controle ${session.controlPort}`+
      `${code==='EADDRINUSE'?' (porta já ocupada por outro programa)':''}: ${e.message}\n`);
    void shutdown(1);
  });
  server.listen(session.controlPort,'127.0.0.1');
}

async function main(){
  const arg=process.argv.indexOf('--session');
  const file=arg>=0?process.argv[arg+1]:'';
  if(!file)throw Error('Uso: daemon.ts --session <arquivo.json>');
  const raw:unknown=JSON.parse(readFileSync(file,'utf8'));
  const check=validateSession(raw);
  if(!('session' in check))throw Error(`Arquivo de sessão inválido: ${check.reason}`);
  session=check.session;
  process.on('SIGINT',()=>void shutdown(0));
  process.on('SIGTERM',()=>void shutdown(0));
  /* Prazo máximo sem contato autenticado (12 h): sessão esquecida ou CLI que morreu
     no meio do start não deixa daemon, Vite e Chromium órfãos para sempre. Contato
     de verdade (status, inspect, ação) renova o prazo. */
  const idleLimitMs=12*60*60*1000;
  const idleTimer=setInterval(()=>{
    if(Date.now()-lastContactMs>idleLimitMs){
      note('Sessão fechada por prazo máximo sem contato (12 h).');
      void shutdown(0);
    }
  },60000);
  idleTimer.unref();
  serve();
  try{
    await startVite();
    await startBrowser();
  }catch(e){
    state.fatal=e instanceof Error?e.message:String(e);
    note(state.fatal);
    /* Fica de pé por um tempo para o CLI conseguir ler o motivo; o fechamento
       encerra o Vite filho e apaga a sessão só no fim. */
    setTimeout(()=>void shutdown(1),20000);
  }
}

/* Só roda como processo da sessão; importar o módulo (testes) não sobe nada. */
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  void main().catch(e=>{note(e);process.stderr.write(String(e)+'\n');void shutdown(1);});

