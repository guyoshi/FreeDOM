/** Ativação real de módulos: a escolha do projeto vira decisão de execução.
 *  Puro (sem fs, sem DOM): o runtime, o Studio e a CLI leem a mesma regra.
 *
 *  Regra: obrigatório sempre liga; ferramenta de autoria (Pillow, OpenCV, Spector) nunca embarca
 *  no jogo; módulo fora de `enabled` fica desligado; pedido (`requested`) continua pedido, sem
 *  prometer. */
import * as z from 'zod';
import {moduleCatalogue} from './modules.ts';

/** Sem estes o jogo não roda: renderização, validação de dados e regras. */
export const requiredModules=['phaser','zod','core'] as const;

export const moduleGateStates=['on','off','requested'] as const;
export type ModuleGateState=typeof moduleGateStates[number];
export type ModuleGateEntry={id:string;title:string;state:ModuleGateState;reason:string};
export type ModuleGate={profile:'2d';on:string[];off:string[];requested:string[];entries:ModuleGateEntry[]};

const selectionSchema=z.strictObject({profile:z.literal('2d'),enabled:z.array(z.string()).max(100),requested:z.array(z.string()).max(100)});
export type ModuleSelectionInput=z.infer<typeof selectionSchema>;

const required=requiredModules as readonly string[];

/** O que o jogo liga, o que fica fora e por quê. Confere id desconhecido e repetido. */
export function moduleGate(selection:ModuleSelectionInput):ModuleGate{
  const s=selectionSchema.parse(selection),catalog=moduleCatalogue();
  const known=new Set(catalog.map(m=>m.id));
  for(const id of [...s.enabled,...s.requested])if(!known.has(id))throw Error('Unknown module: '+id);
  if(new Set(s.enabled).size!==s.enabled.length||new Set(s.requested).size!==s.requested.length)throw Error('Duplicate module');
  const on:string[]=[],off:string[]=[],requested:string[]=[],entries:ModuleGateEntry[]=[];
  for(const m of catalog){
    const entry=(state:ModuleGateState,reason:string)=>{entries.push({id:m.id,title:m.title,state,reason});(state==='on'?on:state==='off'?off:requested).push(m.id);};
    if(required.includes(m.id))entry('on','obrigatório do motor');
    else if(m.kind==='tool')entry('off','ferramenta de autoria: não embarca no jogo');
    else if(s.requested.includes(m.id))entry('requested','pedido: falta avaliar e instalar');
    else if(s.enabled.includes(m.id)&&['integrated','partial'].includes(m.availability))entry('on','ligado pelo projeto');
    else if(!['integrated','partial'].includes(m.availability))entry('off','não disponível ('+m.availability+')');
    else entry('off','desligado pelo projeto');
  }
  return {profile:s.profile,on,off,requested,entries};
}

/** Atalho: um módulo está ligado no jogo deste projeto? */
export function moduleOn(selection:ModuleSelectionInput,id:string):boolean{
  return moduleGate(selection).on.includes(id);
}
