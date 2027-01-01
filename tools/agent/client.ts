/** Cliente local da sessão: fala com o daemon em 127.0.0.1 com o token do arquivo de sessão.
 *  Nada aqui abre porta para fora nem manda comando arbitrário: só as rotas de leitura,
 *  foto e encerramento que o daemon conhece.
 *
 *  Diagnóstico distinto por causa: timeout do cliente não é sessão morta, conexão
 *  recusada é daemon ausente, token recusado é arquivo que não combina com o daemon.
 *  Cada um vira um CallError com `kind` próprio para quem chama traduzir em código de
 *  saída e mensagem que dizem a causa e o próximo passo. */
import type {Session} from './session.ts';

export type Reply<T>={ok:boolean;status:number;data:T};

export type CallErrorKind='timeout'|'refused'|'network';
export class CallError extends Error{
  readonly kind:CallErrorKind;
  readonly operation:string;
  readonly timeoutMs:number;
  constructor(kind:CallErrorKind,operation:string,timeoutMs:number,message:string){
    super(message);
    this.kind=kind;this.operation=operation;this.timeoutMs=timeoutMs;
  }
}

function causeCode(e:unknown):string{
  const cause=(e as {cause?:{code?:unknown}})?.cause;
  return typeof cause?.code==='string'?cause.code:'';
}

export async function call<T>(session:Session,method:'GET'|'POST',path:string,body?:unknown,timeoutMs=30000):Promise<Reply<T>>{
  /* Prazo inválido é erro de quem chamou, dito na hora — não "sessão morta". */
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0)
    throw new TypeError(`timeoutMs inválido para ${method} ${path}: ${String(timeoutMs)} (pede milissegundos finitos e positivos).`);
  const headers:Record<string,string>={'x-freedom-token':session.token};
  if(body!==undefined)headers['content-type']='application/json';
  let res:Response;
  try{
    res=await fetch(`http://127.0.0.1:${session.controlPort}${path}`,{
      method,headers,body:body===undefined?undefined:JSON.stringify(body),
      signal:AbortSignal.timeout(timeoutMs),
    });
  }catch(e){
    const operation=`${method} ${path}`;
    const name=e instanceof Error?e.name:'';
    if(name==='TimeoutError'||name==='AbortError')
      throw new CallError('timeout',operation,timeoutMs,
        `A sessão ${session.id} não respondeu a ${operation} em ${timeoutMs} ms (timeout do cliente; o daemon pode estar ocupado, isso não prova que ele morreu).`);
    if(causeCode(e)==='ECONNREFUSED')
      throw new CallError('refused',operation,timeoutMs,
        `Nada escuta na porta de controle ${session.controlPort} da sessão ${session.id} (conexão recusada: o daemon não está de pé).`);
    throw new CallError('network',operation,timeoutMs,
      `Falha de rede falando com a sessão ${session.id} em ${operation}: ${e instanceof Error?e.message:String(e)}`);
  }
  const text=await res.text();
  let data:unknown;
  try{data=text?JSON.parse(text):{ok:res.ok};}
  catch{data={ok:false,error:{code:'BAD_RESPONSE',message:`Resposta não-JSON da sessão (HTTP ${res.status}): ${text.slice(0,200)}`}};}
  return {ok:res.ok,status:res.status,data:data as T};
}

export type PingData={ok?:boolean;pong?:boolean;id?:string;pid?:number;vitePid?:number;
  ready?:boolean;fatal?:string;error?:{code?:string;message?:string}};

/** Sonda de vida barata: GET /ping não toca na página, então daemon ocupado com perf,
 *  step longo ou página travada continua respondendo. O resultado distingue:
 *  - alive: daemon respondeu com o token certo (identidade conferida; traz os pids
 *    que o próprio daemon declara, para só matar pid confirmado);
 *  - dead: conexão recusada — nada escuta na porta, o daemon não está de pé;
 *  - bad-token: algo escuta mas recusou o token (arquivo não combina com o daemon,
 *    ou a porta foi tomada por outro programa);
 *  - unknown: timeout ou outra falha de rede — não prova morte, não autoriza limpeza. */
export type Probe=
  |{kind:'alive';ping:PingData}
  |{kind:'dead'}
  |{kind:'bad-token';message:string}
  |{kind:'unknown';message:string};

export async function probe(session:Session,timeoutMs=2500):Promise<Probe>{
  try{
    const r=await call<PingData>(session,'GET','/ping',undefined,timeoutMs);
    if(r.ok&&r.data?.ok===true&&r.data.id===session.id)return {kind:'alive',ping:r.data};
    if(r.status===403||r.data?.error?.code==='BAD_TOKEN')
      return {kind:'bad-token',message:r.data?.error?.message??'Token recusado pelo daemon.'};
    return {kind:'unknown',message:`Resposta inesperada do /ping (HTTP ${r.status}).`};
  }catch(e){
    if(e instanceof CallError&&e.kind==='refused')return {kind:'dead'};
    return {kind:'unknown',message:e instanceof Error?e.message:String(e)};
  }
}

/** A sessão está de pé e respondendo ao /ping? (consulta rápida; timeout não é morte,
 *  mas para "está respondendo agora" a resposta é não — quem decide limpar usa probe.) */
export async function alive(session:Session):Promise<boolean>{
  return (await probe(session)).kind==='alive';
}

/** A porta do Vite responde como o servidor do jogo desta engine? Confere identidade
 *  pelo conteúdo do play.html, não só status HTTP: outro programa na porta não passa.
 *  Isso prova "é um Vite do FreeDOM", não "é o Vite desta sessão" — por isso, sozinho,
 *  não autoriza matar pid nenhum. */
export async function viteResponds(session:Session,timeoutMs=1500):Promise<boolean>{
  try{
    const r=await fetch(`http://127.0.0.1:${session.vitePort}/play.html`,
      {signal:AbortSignal.timeout(timeoutMs)});
    if(!r.ok&&r.status!==304)return false;
    const text=await r.text();
    return text.includes('packages/studio/player.ts');
  }catch{return false;}
}
