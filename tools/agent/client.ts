/** Cliente local da sessão: fala com o daemon em 127.0.0.1 com o token do arquivo de sessão.
 *  Nada aqui abre porta para fora nem manda comando arbitrário: só as rotas de leitura,
 *  foto e encerramento que o daemon conhece. */
import type {Session} from './session.ts';

export type Reply<T>={ok:boolean;status:number;data:T};

export async function call<T>(session:Session,method:'GET'|'POST',path:string,body?:unknown,timeoutMs=30000):Promise<Reply<T>>{
  const headers:Record<string,string>={'x-freedom-token':session.token};
  if(body!==undefined)headers['content-type']='application/json';
  const res=await fetch(`http://127.0.0.1:${session.controlPort}${path}`,{
    method,headers,body:body===undefined?undefined:JSON.stringify(body),
    signal:AbortSignal.timeout(timeoutMs),
  });
  const text=await res.text();
  let data:unknown;
  try{data=text?JSON.parse(text):{ok:res.ok};}
  catch{data={ok:false,error:{code:'BAD_RESPONSE',message:text.slice(0,200)}};}
  return {ok:res.ok,status:res.status,data:data as T};
}

/** A sessão está de pé e respondendo? (consulta rápida, para status e limpeza.) */
export async function alive(session:Session):Promise<boolean>{
  try{
    const r=await call<{ok?:boolean}>(session,'GET','/status',undefined,2500);
    return r.ok&&r.data?.ok===true;
  }catch{return false;}
}
