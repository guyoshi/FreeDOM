import {PROGRESSION_PATH,progressionProfileSchema,type ProgressionProfile} from '../core/progression-profile.ts';
const cache=new Map<string,ProgressionProfile|null>(),pending=new Map<string,Promise<void>>();
export const progressionReady=(id:string)=>cache.has(id);
export const progressionOf=(id:string)=>cache.get(id); 
/** A missing authored pack is fine; malformed data fails without silently unlocking everything. */
export function prepareProgression(id:string):Promise<void>{
 if(cache.has(id))return Promise.resolve();const old=pending.get(id);if(old)return old;
 const next=fetch('/media/'+encodeURIComponent(id)+'/'+PROGRESSION_PATH).then(async r=>{
   if(r.status===404){cache.set(id,null);return;}if(!r.ok)throw Error('Não foi possível carregar progressão: '+r.status);
   const text=await r.text();if(!text.trimStart().startsWith('{')){cache.set(id,null);return;}
   cache.set(id,progressionProfileSchema.parse(JSON.parse(text)));
 }).finally(()=>pending.delete(id));pending.set(id,next);return next;
}
