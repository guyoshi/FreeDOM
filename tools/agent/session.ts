/** Sessões do agente (FreeDOM Agent, fase 1): arquivos de sessão e utilidades comuns.
 *  Uma sessão é um jogo aberto de verdade num Chromium isolado, com servidor próprio e
 *  uma porta local de controle. O arquivo da sessão guarda o que o CLI precisa saber
 *  para falar com ela; fica fora do Git, em %TEMP%/freedom-agent (ou FREEDOM_AGENT_HOME). */
import {createHash,randomBytes} from 'node:crypto';
import {mkdirSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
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
export const sessionPath=(id:string)=>join(sessionsDir(),id+'.json');
export const sessionLogPath=(id:string)=>join(sessionsDir(),id+'.log');

export const newSessionId=()=>'s-'+Date.now().toString(36)+'-'+randomBytes(3).toString('hex');
export const newToken=()=>randomBytes(16).toString('hex');
export function projectHash(path:string){
  return createHash('sha256').update(path).digest('hex').slice(0,16);
}

export function saveSession(s:Session){
  mkdirSync(sessionsDir(),{recursive:true});
  writeFileSync(sessionPath(s.id),JSON.stringify(s,null,2)+'\n','utf8');
}

export function readSession(id:string):Session|undefined{
  try{
    const raw=JSON.parse(readFileSync(sessionPath(id),'utf8'));
    return raw&&raw.version===SESSION_VERSION?raw as Session:undefined;
  }catch{return undefined;}
}

export function listSessions():Session[]{
  try{
    return readdirSync(sessionsDir()).filter(f=>f.endsWith('.json'))
      .map(f=>readSession(f.slice(0,-5))).filter((s):s is Session=>!!s)
      .sort((a,b)=>a.startedAt.localeCompare(b.startedAt));
  }catch{return [];}
}

export function removeSession(id:string){
  for(const p of [sessionPath(id),sessionLogPath(id)]){
    try{rmSync(p,{force:true});}catch{/* já foi */}
  }
}

/** Uma porta livre em 127.0.0.1 (o SO escolhe e devolvemos). */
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
