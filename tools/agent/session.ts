/** Sessões do agente (FreeDOM Agent, fase 1): arquivos de sessão e utilidades comuns.
 *  Uma sessão é um jogo aberto de verdade num Chromium isolado, com servidor próprio e
 *  uma porta local de controle. O arquivo da sessão guarda o que o CLI precisa saber
 *  para falar com ela; fica fora do Git, em %TEMP%/freedom-agent (ou FREEDOM_AGENT_HOME).
 *
 *  Endurecimento: o arquivo guarda um token e pids, então ele é tratado como entrada
 *  não confiável na leitura — id em formato fechado (sem travessia de caminho), campo
 *  a campo validado, escrita atômica (temporário + rename) e atualização que relê o
 *  arquivo antes de aplicar só o campo dela (CLI grava daemonPid, daemon grava
 *  vitePid, um não apaga o pid do outro). Arquivo inválido nunca vira sessão e nunca
 *  autoriza matar pid nenhum; ele aparece listado como inválido para limpeza manual. */
import {createHash,randomBytes} from 'node:crypto';
import {chmodSync,closeSync,fsyncSync,mkdirSync,openSync,readdirSync,readFileSync,renameSync,rmSync,writeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';

export const SESSION_VERSION=1 as const;
export type AgentMode='headless'|'visible';
export type Session={
  version:typeof SESSION_VERSION;
  id:string;
  /** Caminho do projeto, relativo à pasta do FreeDOM, com barras para a URL. */
  projectRel:string;
  projectAbs:string;
  projectHash:string;
  url:string;
  vitePort:number;
  controlPort:number;
  token:string;
  mode:AgentMode;
  software:boolean;
  /** Contexto com toque (hasTouch): liga o caminho de toque da página (--touch). */
  touch?:boolean;
  /** Semente do sorteio do jogo (--seed) e modo de teste (--deterministic: ?teste=1). */
  seed?:number|null;
  deterministic?:boolean;
  /** Pasta da gravação (--record): vídeo, trace, eventos e manifest. */
  recordDir?:string;
  viewport:{width:number;height:number};
  startedAt:string;
  daemonPid:number;
  vitePid:number;
  engineVersion:string;
  chromium:string;
};

export const agentHome=()=>process.env.FREEDOM_AGENT_HOME||join(tmpdir(),'freedom-agent');
export const sessionsDir=()=>join(agentHome(),'sessions');

/** Formato fechado do id gerado por newSessionId: s-<base36>-<6 hex>. Qualquer outra
 *  coisa (inclusive ../../algo) é recusada antes de virar caminho de arquivo. */
export const SESSION_ID_RE=/^s-[0-9a-z]+-[0-9a-f]{6}$/;
export const isSessionId=(id:unknown):id is string=>typeof id==='string'&&SESSION_ID_RE.test(id);

export function sessionPath(id:string){
  if(!isSessionId(id))throw Error(`Id de sessão inválido: ${JSON.stringify(id)} (formato esperado: s-<base36>-<6 hex>)`);
  return join(sessionsDir(),id+'.json');
}
export function sessionLogPath(id:string){
  if(!isSessionId(id))throw Error(`Id de sessão inválido: ${JSON.stringify(id)} (formato esperado: s-<base36>-<6 hex>)`);
  return join(sessionsDir(),id+'.log');
}

export const newSessionId=()=>'s-'+Date.now().toString(36)+'-'+randomBytes(3).toString('hex');
export const newToken=()=>randomBytes(16).toString('hex');
export function projectHash(path:string){
  return createHash('sha256').update(path).digest('hex').slice(0,16);
}

const isInt=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v);
const isPort=(v:unknown):v is number=>isInt(v)&&v>=1&&v<=65535;
const isPid=(v:unknown):v is number=>isInt(v)&&v>=0;
const isNonEmptyString=(v:unknown):v is string=>typeof v==='string'&&v.length>0;

/** Valida um objeto qualquer como sessão. Devolve a sessão limpa (só campos
 *  conhecidos) ou o motivo da recusa. `expectedId` confere o id de dentro do arquivo
 *  com o nome do arquivo: arquivo renomeado/copiado não finge ser outra sessão. */
export function validateSession(raw:unknown,expectedId?:string):{session:Session}|{reason:string}{
  const bad=(reason:string)=>({reason});
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return bad('o arquivo não contém um objeto JSON');
  const r=raw as Record<string,unknown>;
  if(r.version!==SESSION_VERSION)return bad(`version ${JSON.stringify(r.version)} (esperado ${SESSION_VERSION})`);
  if(!isSessionId(r.id))return bad(`id fora do formato fechado: ${JSON.stringify(r.id)}`);
  if(expectedId!==undefined&&r.id!==expectedId)return bad(`id dentro do arquivo (${String(r.id)}) difere do nome do arquivo (${expectedId})`);
  if(!isNonEmptyString(r.projectRel)||r.projectRel.startsWith('/')||/^[A-Za-z]:/.test(r.projectRel)
    ||r.projectRel.split(/[\\/]/).includes('..'))
    return bad(`projectRel não é caminho relativo sem "..": ${JSON.stringify(r.projectRel)}`);
  if(!isNonEmptyString(r.projectAbs))return bad('projectAbs ausente ou não é texto');
  if(typeof r.projectHash!=='string'||!/^[0-9a-f]{16}$/.test(r.projectHash))
    return bad('projectHash não é hexadecimal de 16 caracteres');
  if(!isPort(r.vitePort))return bad(`vitePort fora de 1–65535: ${JSON.stringify(r.vitePort)}`);
  if(!isPort(r.controlPort))return bad(`controlPort fora de 1–65535: ${JSON.stringify(r.controlPort)}`);
  if(r.vitePort===r.controlPort)return bad('vitePort e controlPort são a mesma porta');
  if(typeof r.token!=='string'||!/^[0-9a-f]{32}$/.test(r.token))
    return bad('token não é hexadecimal de 32 caracteres');
  if(r.mode!=='headless'&&r.mode!=='visible')return bad(`mode desconhecido: ${JSON.stringify(r.mode)}`);
  if(typeof r.software!=='boolean')return bad('software não é booleano');
  if(r.touch!==undefined&&typeof r.touch!=='boolean')return bad('touch não é booleano');
  if(r.deterministic!==undefined&&typeof r.deterministic!=='boolean')return bad('deterministic não é booleano');
  if(r.seed!==undefined&&r.seed!==null&&!(isInt(r.seed)&&r.seed>=1&&r.seed<=4294967295))
    return bad(`seed fora de inteiro 1–4294967295: ${JSON.stringify(r.seed)}`);
  if(r.recordDir!==undefined&&!isNonEmptyString(r.recordDir))return bad('recordDir não é texto');
  const vp=r.viewport as Record<string,unknown>|undefined;
  if(!vp||typeof vp!=='object'||!isInt(vp.width)||!isInt(vp.height)
    ||vp.width<320||vp.width>7680||vp.height<240||vp.height>4320)
    return bad(`viewport fora de 320×240 até 7680×4320: ${JSON.stringify(r.viewport)}`);
  if(!isNonEmptyString(r.startedAt)||Number.isNaN(Date.parse(r.startedAt)))
    return bad(`startedAt não é data válida: ${JSON.stringify(r.startedAt)}`);
  if(!isPid(r.daemonPid))return bad(`daemonPid não é inteiro ≥ 0: ${JSON.stringify(r.daemonPid)}`);
  if(!isPid(r.vitePid))return bad(`vitePid não é inteiro ≥ 0: ${JSON.stringify(r.vitePid)}`);
  if(!isNonEmptyString(r.engineVersion))return bad('engineVersion ausente ou não é texto');
  if(!isNonEmptyString(r.chromium))return bad('chromium ausente ou não é texto');
  let url:URL;
  try{url=new URL(String(r.url));}catch{return bad(`url inválida: ${JSON.stringify(r.url)}`);}
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||Number(url.port)!==r.vitePort)
    return bad(`url não é http em 127.0.0.1 na porta do Vite (${String(r.vitePort)}): ${JSON.stringify(r.url)}`);
  const session:Session={
    version:SESSION_VERSION,id:r.id,projectRel:r.projectRel,projectAbs:r.projectAbs,
    projectHash:r.projectHash,url:String(r.url),vitePort:r.vitePort,controlPort:r.controlPort,
    token:r.token,mode:r.mode,software:r.software,
    ...(r.touch!==undefined?{touch:r.touch}:{}),
    ...(r.seed!==undefined?{seed:r.seed as number|null}:{}),
    ...(r.deterministic!==undefined?{deterministic:r.deterministic}:{}),
    ...(r.recordDir!==undefined?{recordDir:r.recordDir}:{}),
    viewport:{width:vp.width,height:vp.height},startedAt:r.startedAt,
    daemonPid:r.daemonPid,vitePid:r.vitePid,engineVersion:r.engineVersion,chromium:r.chromium,
  };
  return {session};
}

/** Grava a sessão de forma atômica: arquivo temporário único na mesma pasta (0600 no
 *  POSIX — o arquivo guarda o token), fsync e rename por cima. Leitor no meio da
 *  escrita vê o arquivo antigo inteiro ou o novo inteiro, nunca JSON truncado.
 *  No Windows, renomear sobre arquivo aberto por outro processo pode falhar por um
 *  instante: tenta de novo por até ~1 s antes de desistir (e apaga o temporário). */
export function saveSession(s:Session){
  const check=validateSession(s,s.id);
  if('reason' in check)throw Error(`Sessão inválida, não gravada: ${check.reason}`);
  mkdirSync(sessionsDir(),{recursive:true,mode:0o700});
  const target=sessionPath(s.id);
  const tmp=join(sessionsDir(),`.${s.id}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
  const fd=openSync(tmp,'w',0o600);
  try{
    writeSync(fd,JSON.stringify(check.session,null,2)+'\n');
    fsyncSync(fd);
  }finally{closeSync(fd);}
  try{chmodSync(tmp,0o600);}catch{/* Windows: a ACL da pasta temporária do usuário é a proteção */}
  let lastError:unknown;
  for(let attempt=0;attempt<20;attempt++){
    try{renameSync(tmp,target);return;}
    catch(e){
      lastError=e;
      const code=(e as NodeJS.ErrnoException).code;
      if(code!=='EPERM'&&code!=='EBUSY'&&code!=='EACCES')break;
      /* Espera curta e síncrona: saveSession é chamado de caminhos síncronos. */
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50);
    }
  }
  try{rmSync(tmp,{force:true});}catch{/* já foi */}
  throw lastError instanceof Error?lastError:Error(String(lastError));
}

export type SessionRead=
  |{kind:'ok';session:Session}
  |{kind:'missing'}
  |{kind:'invalid';reason:string;path:string};

/** Leitura detalhada: distingue "não existe" de "existe mas é inválido" — os dois
 *  pedem diagnósticos diferentes e nenhum dos dois autoriza matar pid. */
export function readSessionDetailed(id:string):SessionRead{
  if(!isSessionId(id))return {kind:'invalid',reason:`id fora do formato fechado: ${JSON.stringify(id)}`,path:''};
  const path=sessionPath(id);
  let text:string;
  try{text=readFileSync(path,'utf8');}
  catch(e){
    if((e as NodeJS.ErrnoException).code==='ENOENT')return {kind:'missing'};
    return {kind:'invalid',reason:`não deu para ler o arquivo: ${e instanceof Error?e.message:String(e)}`,path};
  }
  let raw:unknown;
  try{raw=JSON.parse(text);}
  catch(e){return {kind:'invalid',reason:`JSON inválido: ${e instanceof Error?e.message:String(e)}`,path};}
  const check=validateSession(raw,id);
  return 'session' in check?{kind:'ok',session:check.session}:{kind:'invalid',reason:check.reason,path};
}

export function readSession(id:string):Session|undefined{
  const r=readSessionDetailed(id);
  return r.kind==='ok'?r.session:undefined;
}

/** Atualiza só os campos do patch, relendo o arquivo atual antes: quem grava por
 *  último não apaga o pid que o outro lado acabou de gravar. Devolve a sessão
 *  gravada, ou undefined se o arquivo sumiu ou ficou inválido no meio. */
export function updateSession(id:string,patch:Partial<Session>):Session|undefined{
  const current=readSession(id);
  if(!current)return undefined;
  const merged={...current,...patch,id:current.id};
  saveSession(merged);
  return readSession(id);
}

export function listSessions():Session[]{
  try{
    return readdirSync(sessionsDir()).filter(f=>f.endsWith('.json'))
      .map(f=>readSession(f.slice(0,-5))).filter((s):s is Session=>!!s)
      .sort((a,b)=>a.startedAt.localeCompare(b.startedAt));
  }catch{return [];}
}

export type InvalidSessionFile={file:string;path:string;reason:string};

/** Arquivos de sessão que não validam. Eles não somem em silêncio: o status os lista
 *  (sem matar pid nenhum deles) para limpeza manual consciente. */
export function listInvalidSessions():InvalidSessionFile[]{
  let files:string[];
  try{files=readdirSync(sessionsDir()).filter(f=>f.endsWith('.json'));}
  catch{return [];}
  const out:InvalidSessionFile[]=[];
  for(const file of files){
    const id=file.slice(0,-5);
    const r=readSessionDetailed(id);
    if(r.kind==='invalid')out.push({file,path:join(sessionsDir(),file),reason:r.reason});
  }
  return out;
}

/** Remove arquivo e log da sessão. Id fora do formato fechado não remove nada
 *  (devolve false): sem travessia para fora da pasta de sessões. */
export function removeSession(id:string):boolean{
  if(!isSessionId(id))return false;
  for(const p of [sessionPath(id),sessionLogPath(id)]){
    try{rmSync(p,{force:true});}catch{/* já foi */}
  }
  return true;
}

/** Uma porta livre em 127.0.0.1 (o SO escolhe e devolvemos). Quem liga depois ainda
 *  pode perder a corrida para outro programa: quem liga trata o erro de ligação. */
export function freePort():Promise<number>{
  return new Promise((done,fail)=>{
    const server=createServer();
    server.once('error',fail);
    server.listen(0,'127.0.0.1',()=>{
      const addr=server.address();
      const port=typeof addr==='object'&&addr?addr.port:0;
      server.close(()=>port?done(port):fail(Error('sem porta livre')));
    });
  });
}

export const sleep=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms));
