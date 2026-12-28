/** Event pages: who reacts, when, and how. The last page whose condition holds wins. */
import * as z from 'zod';
import {conditionSchema,checkConditionBudget,evaluateCondition} from './conditions.ts';
import {behaviorSchema} from './behavior-schema.ts';
import {ScopedValues} from './scoped.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
export const triggerKinds=['interact','touch','auto','parallel'] as const;
export type TriggerKind=typeof triggerKinds[number];
export const triggerNames:Record<TriggerKind,string>={interact:'Interagir',touch:'Encostar',auto:'Automático (uma vez ao ativar)',parallel:'Em paralelo (repete)'};
export const pageSchema=z.strictObject({trigger:z.enum(triggerKinds),eventId:id.optional(),condition:conditionSchema.optional(),behavior:behaviorSchema.optional(),/** Talk pages: the HUD adds a red dot to the speech balloon. */ important:z.boolean().optional()});
export const pagesSchema=z.array(pageSchema).max(20).superRefine((pages,ctx)=>{
  for(const p of pages)if(p.condition)try{checkConditionBudget(p.condition);}catch(e){ctx.addIssue({code:'custom',message:(e as Error).message});}
});
export type Page=z.infer<typeof pageSchema>;
export type Holder={id:string;eventId?:string;pages?:Page[]};
/** Without pages, `eventId` alone is one "interact" page. */
export function activePage(holder:Holder,values:ReadonlyMap<string,unknown>):Page|undefined{
  if(!holder.pages?.length)return holder.eventId?{trigger:'interact',eventId:holder.eventId}:undefined;
  const scoped=new ScopedValues(values,holder.id);
  return [...holder.pages].reverse().find(p=>!p.condition||evaluateCondition(p.condition,scoped));
}
