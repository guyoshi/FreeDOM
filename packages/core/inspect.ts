/** Inspeção somente leitura (fase 2 do plano "FreeDOM pronta para IA").
 *  A página publica o que está fazendo para uma IA (ou o criador) olhar — nunca um jeito de
 *  mudar o jogo. O motor registra as seções genéricas (view, world, ui, runLog); um jogo
 *  registra as suas chamando `register(id, leitor)` do próprio código (ou do módulo dele),
 *  sem tocar na engine: ex.: register('maria', () => ({energia: 40, moeda: 12})).
 *  Cada leitor roda dentro da página: o erro de uma seção vira `{error}` na resposta e não
 *  derruba as outras. Nada aqui é usado pelo jogo para jogar. */
export type InspectReader=()=>unknown;
export type InspectSection={id:string;label?:string;data:unknown};
export type InspectAnswer={at:number;sections:InspectSection[]};

export class InspectRegistry{
  private readers=new Map<string,{read:InspectReader;label?:string}>();
  register(id:string,read:InspectReader,label?:string){
    if(!/^[a-z][A-Za-z0-9_-]*$/.test(id))throw Error('id de inspeção inválido: '+id);
    this.readers.set(id,{read,label});
    return this;
  }
  has(id:string){return this.readers.has(id);}
  ids(){return [...this.readers.keys()];}
  /** Lê as seções pedidas (ou todas). Seção pedida que não existe volta com o aviso. */
  read(only?:string[]):InspectSection[]{
    const want=only&&only.length?only:[...this.readers.keys()];
    const out:InspectSection[]=[];
    for(const id of want){
      const r=this.readers.get(id);
      if(!r){out.push({id,data:{error:'seção não registrada'}});continue;}
      try{out.push({id,label:r.label,data:r.read()});}
      catch(e){out.push({id,label:r.label,data:{error:e instanceof Error?e.message:String(e)}});}
    }
    return out;
  }
  /** Sem `entity`, comportamento de sempre. Com `entity`, cada seção é filtrada para
   *  só o que casa com aquele id/item/name (ver filterInspectEntity) e o corte por
   *  `limit` vale depois do filtro. */
  answer(only?:string[],limit=0,entity?:string):InspectAnswer{
    return {at:Date.now(),sections:this.read(only).map(s=>({...s,
      data:trimInspect(entity?filterInspectEntity(s.data,entity):s.data,limit)}))};
  }
}

export const newInspectRegistry=()=>new InspectRegistry();

/** Encurta listas compridas para a inspeção não virar um romance: cada lista com mais de
 *  `limit` itens guarda os primeiros e o total vai para `_cut` (caminho → {shown,total}). */
export function trimInspect(data:unknown,limit:number):unknown{
  if(!(limit>0))return data;
  const cut:Record<string,{shown:number;total:number}>={};
  const walk=(value:unknown,path:string):unknown=>{
    if(Array.isArray(value)){
      const items=value.length>limit?value.slice(0,limit):value;
      if(value.length>limit)cut[path||'root']={shown:limit,total:value.length};
      return items.map(item=>walk(item,path));
    }
    if(value&&typeof value==='object'){
      const out:Record<string,unknown>={};
      for(const [key,v] of Object.entries(value as Record<string,unknown>))out[key]=walk(v,path?path+'.'+key:key);
      return out;
    }
    return value;
  };
  const result=walk(data,'');
  if(Object.keys(cut).length&&result&&typeof result==='object'&&!Array.isArray(result))
    return {...(result as Record<string,unknown>),_cut:cut};
  return result;
}

/** Filtro por entidade: mantém só os objetos cujo `id`, `item` ou `name` casa com o
 *  pedido (name sem diferenciar maiúsculas), em qualquer profundidade — o objeto que
 *  casa volta inteiro, os ancestrais voltam só com o caminho até ele. Item de lista
 *  que não contém a entidade sai e entra na conta `cut`. Seção sem a entidade volta
 *  vazia com o aviso `_entity:{id,found:false,cut}`, nunca erro: as outras seções
 *  continuam valendo. Seção em erro (`{error}`) volta como está. Lista na raiz vira
 *  `{_entity,items}` para o aviso caber; objeto na raiz ganha `_entity` ao lado. */
export function filterInspectEntity(data:unknown,entity:string):unknown{
  if(data&&typeof data==='object'&&!Array.isArray(data)
    &&typeof (data as Record<string,unknown>).error==='string')return data;
  let found=false,cut=0;
  const matches=(o:Record<string,unknown>)=>['id','item','name'].some(k=>{
    const v=o[k];if(typeof v!=='string'&&typeof v!=='number')return false;
    return String(v)===entity||(k==='name'&&String(v).toLowerCase()===entity.toLowerCase());
  });
  const walk=(value:unknown):{keep:boolean;value?:unknown}=>{
    if(Array.isArray(value)){
      const items:unknown[]=[];
      for(const item of value){const r=walk(item);if(r.keep)items.push(r.value);else cut++;}
      return items.length?{keep:true,value:items}:{keep:false};
    }
    if(value&&typeof value==='object'){
      const o=value as Record<string,unknown>;
      if(matches(o)){found=true;return {keep:true,value:o};}
      const out:Record<string,unknown>={};
      for(const [k,v] of Object.entries(o)){const r=walk(v);if(r.keep)out[k]=r.value;}
      return Object.keys(out).length?{keep:true,value:out}:{keep:false};
    }
    return {keep:false};
  };
  const r=walk(data);
  const note={id:entity,found,cut};
  if(!r.keep)return {_entity:note};
  if(Array.isArray(r.value))return {_entity:note,items:r.value};
  return {...(r.value as Record<string,unknown>),_entity:note};
}
