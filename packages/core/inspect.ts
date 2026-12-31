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
  answer(only?:string[],limit=0):InspectAnswer{
    return {at:Date.now(),sections:this.read(only).map(s=>({...s,data:trimInspect(s.data,limit)}))};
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
