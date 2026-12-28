/** Fixed effects shipped with FreeDOM: every project can run them by ID, none can change them.
    Project-specific effects are ordinary recipes of the project (made by hand or by an AI). */
import {effectPresets} from './effects.ts';
/** Stands for "whoever the effect is run on"; filled in when the effect runs. */
export const EFFECT_TARGET='fx-alvo';
export type BuiltinEffect={id:string;name:string;kind:'screen'|'action';steps:readonly Record<string,unknown>[]};
const screenNames:Record<string,string>={'fx-clear':'Dia / limpar','fx-night':'Noite com lanterna','fx-rain':'Chuva','fx-tempestade':'Tempestade','fx-snow':'Neve','fx-memory':'Memória sépia','fx-cycle':'Ciclo dia/noite','fx-water':'Ondulação','fx-fog':'Névoa'};
const burst=(color:string,count:number)=>({action:'particles.burst',entityId:EFFECT_TARGET,count,color});
export const builtinEffects:readonly BuiltinEffect[]=[
 ...effectPresets().map(p=>({id:p.id,name:screenNames[p.id]??p.id,kind:'screen' as const,steps:p.steps})),
 {id:'fx-colheita',name:'Colheita brilhante',kind:'action',steps:[{action:'material.set',targetId:EFFECT_TARGET,material:'glow',strength:.7},burst('#ffe66b',24),{action:'wait',durationMs:600},{action:'material.set',targetId:EFFECT_TARGET,material:'none',strength:0}]},
 {id:'fx-impacto',name:'Impacto',kind:'action',steps:[{action:'camera.shake',durationMs:300,intensity:.01},burst('#ffffff',16)]},
 {id:'fx-presente',name:'Presente recebido',kind:'action',steps:[burst('#ff8fb3',20),{action:'wait',durationMs:250},burst('#ffe66b',12)]}
];
/** A project recipe or, failing that, a fixed effect of the engine. */
export function findRecipe<T extends {id:string}>(library:readonly T[],id:string):T|undefined{
 return library.find(r=>r.id===id)??builtinEffects.find(e=>e.id===id) as unknown as T|undefined;
}
