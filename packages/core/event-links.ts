/** Who fires each event on a map, and changing that link. Shared by the editor and agents. */
import type {Scene} from './model.ts';
import type {Page,TriggerKind} from './pages.ts';
import type {Condition} from './conditions.ts';
export type HolderKind='entity'|'object'|'region';
/** `page` is -1 when the holder only has its plain `eventId`. */
export type EventUse={kind:HolderKind;id:string;page:number;trigger:TriggerKind;condition?:Condition};
type Holder={id:string;eventId?:string;pages?:Page[]};
export function holders(map:Scene):{kind:HolderKind;holder:Holder}[]{
  return [...map.entities.map(holder=>({kind:'entity' as const,holder})),...(map.objects??[]).map(holder=>({kind:'object' as const,holder})),...(map.regions??[]).map(holder=>({kind:'region' as const,holder}))];
}
/** Pages win over the plain `eventId`, the same way the game reads them. */
export function eventUses(map:Scene,eventId:string):EventUse[]{
  return holders(map).flatMap(({kind,holder}):EventUse[]=>holder.pages?.length
    ?holder.pages.flatMap((p,page)=>p.eventId===eventId?[{kind,id:holder.id,page,trigger:p.trigger,condition:p.condition}]:[])
    :holder.eventId===eventId?[{kind,id:holder.id,page:-1,trigger:kind==='region'?'touch':'interact'}]:[]);
}
function find(map:Scene,id:string){
  const found=holders(map).find(h=>h.holder.id===id);if(!found)throw Error('Não está no mapa: '+id);return found;
}
/** Points a character, object or area at an event without overwriting what it already does. */
export function linkEvent(map:Scene,holderId:string,eventId:string){
  const {kind,holder}=find(map,holderId);
  if(!holder.pages?.length&&!holder.eventId){holder.eventId=eventId;return;}
  if(kind==='region')throw Error('Essa área já tem um evento.');
  holder.pages??=[{trigger:'interact',eventId:holder.eventId!}];
  holder.pages.push({trigger:'interact',eventId});
}
export function unlinkEvent(map:Scene,use:EventUse){
  const {holder}=find(map,use.id);
  if(use.page<0){delete holder.eventId;return;}
  holder.pages!.splice(use.page,1);
  if(!holder.pages!.length){delete holder.pages;delete holder.eventId;}
}
/** Changing the trigger or condition of a plain link turns it into a page. Areas only have the plain link. */
export function setUse(map:Scene,use:EventUse,patch:{trigger?:TriggerKind;condition?:Condition|null}){
  const {kind,holder}=find(map,use.id);
  if(kind==='region')throw Error('Áreas disparam sempre ao entrar.');
  let index=use.page;
  if(index<0){holder.pages=[{trigger:'interact',eventId:holder.eventId!}];index=0;}
  const page=holder.pages![index];
  if(patch.trigger)page.trigger=patch.trigger;
  if(patch.condition===null)delete page.condition;else if(patch.condition)page.condition=patch.condition;
}
