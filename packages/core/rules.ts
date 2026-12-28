/** Data contract for simulation rules. The engine has no game-specific attributes, items or jobs. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
const unique=<T extends {id:string}>(list:T[])=>new Set(list.map(x=>x.id)).size===list.length;
const stack=z.strictObject({item:id,count:int.min(1).max(9999)});
export const interactionSchema=z.strictObject({
  id,label:z.string().min(1),work:int.min(1).max(10000),skill:id.optional(),
  requires:z.array(stack).max(20).default([]),gives:z.array(stack).max(20).default([]),
  /** Keep rewards on the worker instead of depositing automatically in shared stock. */
  givesTo:z.enum(['agent','warehouse']).optional(),
  effects:z.array(z.strictObject({attribute:id,delta:int})).max(20).default([]),
  cooldown:int.min(0).max(100000).default(0),
  /** The object is used up and leaves the map. */
  removes:z.boolean().optional(),
  /** Replace the consumed scenery with another prop; optionally continue work on it. */
  replacement:z.strictObject({pack:id,prop:id,followUp:id.optional(),delayTicks:int.min(0).max(100).default(0),animation:z.enum(['fall']).optional()}).optional(),
  /** Character states changed on completion; an empty value clears the state. */
  sets:z.record(id,z.string().max(60)).optional(),
  /** Effect run on the character each time the action completes (fixed or project effect). */
  effectId:id.optional(),
  /** Optional reusable work animation: a handheld sprite and falling particles. */
  workVisual:z.strictObject({motion:z.enum(['strike','pour']).optional(),reaction:z.enum(['shake']).optional(),image:z.string().startsWith('data:image/png;base64,').max(200000),particles:z.string().startsWith('data:image/png;base64,').max(200000).optional()}).optional()
});
export const rulesSchema=z.strictObject({
  schemaVersion:z.literal(1),
  attributes:z.array(z.strictObject({id,max:int.min(1).max(100000),initial:int.min(0),perTick:int.min(-1000).max(1000)})).max(50).refine(unique,'Duplicate attribute'),
  objectTypes:z.array(z.strictObject({id,label:z.string().min(1),interactions:z.array(interactionSchema).max(20).refine(unique,'Duplicate interaction')})).max(500).refine(unique,'Duplicate object type'),
  /** Item a character must carry in its own bag to do an interaction (by interaction id; fishing is "pescar"). */
  tools:z.record(id,id).optional(),
  autonomy:z.array(z.strictObject({attribute:id,below:int,objectType:id,interaction:id,priority:int.min(0).max(100)})).max(100)
}).superRefine((r,ctx)=>{
  const attributes=new Set(r.attributes.map(a=>a.id));
  const fail=(message:string)=>ctx.addIssue({code:'custom',message});
  for(const a of r.attributes)if(a.initial>a.max)fail('Initial above max: '+a.id);
  for(const t of r.objectTypes)for(const i of t.interactions){
    for(const e of i.effects)if(!attributes.has(e.attribute))fail('Unknown attribute: '+e.attribute);
    if(i.replacement&&(!i.removes||!t.id.startsWith('tag-')))fail('Replacement requires a consumed tagged prop: '+t.id+'.'+i.id);
  }
  for(const a of r.autonomy){
    if(!attributes.has(a.attribute))fail('Unknown attribute: '+a.attribute);
    if(!r.objectTypes.find(t=>t.id===a.objectType)?.interactions.some(i=>i.id===a.interaction))fail(`Unknown interaction: ${a.objectType}.${a.interaction}`);
  }
});
export type Rules=z.infer<typeof rulesSchema>;
export type Interaction=z.infer<typeof interactionSchema>;
