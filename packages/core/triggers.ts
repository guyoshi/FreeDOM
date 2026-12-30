import * as z from 'zod';
import {EventRunner,validateRecipe} from './events.ts';
import type {EventPort,EventRecipe} from './events.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const match=z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('interaction'),targetId:id}),
 z.strictObject({type:z.literal('region.enter'),regionId:id,entityId:id.optional()}),
 z.strictObject({type:z.literal('signal'),name:id}),
 z.strictObject({type:z.literal('tick'),tick:z.number().int().nonnegative()})
]);
export const triggerSchema=z.strictObject({id,when:match,recipeId:id,once:z.boolean().default(false),priority:z.number().int().min(-100).max(100).default(0)});
export type Trigger=z.infer<typeof triggerSchema>;
export type TriggerSignal=z.infer<typeof match>;
const triggerList=z.array(triggerSchema).max(500).refine(a=>new Set(a.map(t=>t.id)).size===a.length,'Duplicate trigger ID');
const recipeList=z.array(z.strictObject({id,steps:z.array(z.unknown()),skippable:z.boolean().optional()})).max(500).refine(a=>new Set(a.map(r=>r.id)).size===a.length,'Duplicate recipe ID');
const savedSchema=z.strictObject({schemaVersion:z.literal(1),completed:z.array(id).max(500).refine(a=>new Set(a).size===a.length)});
/** Scene regions with an eventId are authoring shorthand for region.enter triggers. */
export function regionTriggers(regions:readonly {id:string;eventId?:string}[]):Trigger[]{
  return regions.filter(r=>r.eventId).map(r=>triggerSchema.parse({id:'region-'+r.id,when:{type:'region.enter',regionId:r.id},recipeId:r.eventId}));
}
export function triggerCatalogue(){return z.toJSONSchema(triggerSchema);}
export class TriggerDispatcher{
 private triggers:Trigger[];
 private recipes:EventRecipe[];
 private completed:Set<string>;
 private busy=false;
 private entityIds?:readonly string[];
 constructor(triggers:unknown,recipes:unknown,entityIds?:readonly string[],saved:unknown={schemaVersion:1,completed:[]}){
  this.entityIds=entityIds&&[...entityIds];
  this.triggers=triggerList.parse(triggers).sort((a,b)=>b.priority-a.priority||(a.id<b.id?-1:a.id>b.id?1:0));
  const all=recipeList.parse(recipes);
  if(all.length)validateRecipe(all[0],entityIds,all.slice(1));
  this.recipes=all as EventRecipe[];
  this.completed=new Set(savedSchema.parse(saved).completed);
  for(const t of this.triggers)if(!this.recipes.some(r=>r.id===t.recipeId))throw Error('Missing trigger recipe: '+t.recipeId);
  for(const key of this.completed)if(!this.triggers.some(t=>t.id===key&&t.once))throw Error('Unknown completed trigger: '+key);
 }
 snapshot(){return {schemaVersion:1,completed:[...this.completed].sort()};}
 async dispatch(raw:unknown,runner:EventRunner,port:EventPort){
  const signal=match.parse(raw);
  if(this.busy||runner.active)return {status:'busy' as const,executed:[]};
  this.busy=true;
  const executed:string[]=[];
  try{
   for(const t of this.triggers){
    if(t.once&&this.completed.has(t.id))continue;
    if(!Object.entries(t.when).every(([key,value])=>Object.hasOwn(signal,key)&&Object.is((signal as Record<string,unknown>)[key],value)))continue;
    const recipe=this.recipes.find(r=>r.id===t.recipeId)!;
    await runner.run(recipe,port,this.entityIds,this.recipes.filter(r=>r.id!==recipe.id));
    if(t.once)this.completed.add(t.id);executed.push(t.id);
   }
   return {status:'completed' as const,executed};
  }finally{this.busy=false;}
 }
}
