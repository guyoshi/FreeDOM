/** One catalogue owns action schema, documentation and execution. */
import * as z from 'zod';
const nonempty=z.string().min(1).regex(/\S/);
const duration=z.number().int().min(0).max(60000);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export interface EventPort {
  showDialogue(speaker:string,text:string):Promise<void>;
  focusCamera(entityId:string,zoom:number,durationMs:number):Promise<void>;
  resetCamera(durationMs:number):Promise<void>;
  wait(durationMs:number):Promise<void>;
  shakeCamera?(durationMs:number,intensity:number):Promise<void>;
  flashCamera?(durationMs:number,color:string):Promise<void>;
  fadeCamera?(direction:'in'|'out',durationMs:number,color:string):Promise<void>;
  setAmbientLight?(color:string):Promise<void>;
  burstParticles?(entityId:string,count:number,color:string):Promise<void>;
}
function action<S extends z.ZodType>(schema:S,description:string,execute:(s:z.infer<S>,port:EventPort)=>Promise<void>,portKey:keyof EventPort){
  return {schema,description,portKey,execute:(s:unknown,p:EventPort)=>execute(schema.parse(s),p)};
}
const registry=Object.freeze({
  'dialogue.show':action(z.strictObject({action:z.literal('dialogue.show'),speaker:nonempty,text:nonempty}),'Show dialogue and wait for confirmation.',(s,p)=>p.showDialogue(s.speaker,s.text),'showDialogue'),
  'camera.focus':action(z.strictObject({action:z.literal('camera.focus'),entityId:nonempty,zoom:z.number().min(1).max(3),durationMs:duration}),'Focus an entity, zoom and pan.',(s,p)=>p.focusCamera(s.entityId,s.zoom,s.durationMs),'focusCamera'),
  'camera.reset':action(z.strictObject({action:z.literal('camera.reset'),durationMs:duration}),'Restore normal camera.',(s,p)=>p.resetCamera(s.durationMs),'resetCamera'),
  'wait':action(z.strictObject({action:z.literal('wait'),durationMs:duration}),'Wait for presentation time.',(s,p)=>p.wait(s.durationMs),'wait'),
  'camera.shake':action(z.strictObject({action:z.literal('camera.shake'),durationMs:duration,intensity:z.number().min(0).max(.08)}),'Shake camera with bounded intensity.',(s,p)=>p.shakeCamera!(s.durationMs,s.intensity),'shakeCamera'),
  'camera.flash':action(z.strictObject({action:z.literal('camera.flash'),durationMs:duration,color}),'Flash camera using an RGB color.',(s,p)=>p.flashCamera!(s.durationMs,s.color),'flashCamera'),
  'transition.fade':action(z.strictObject({action:z.literal('transition.fade'),direction:z.enum(['in','out']),durationMs:duration,color}),'Fade the current view in or out.',(s,p)=>p.fadeCamera!(s.direction,s.durationMs,s.color),'fadeCamera'),
  'lighting.ambient':action(z.strictObject({action:z.literal('lighting.ambient'),color}),'Set ambient light color (requires lightable sprites).',(s,p)=>p.setAmbientLight!(s.color),'setAmbientLight'),
  'particles.burst':action(z.strictObject({action:z.literal('particles.burst'),entityId:nonempty,count:z.number().int().min(1).max(100),color}),'Short pooled particle burst at an entity.',(s,p)=>p.burstParticles!(s.entityId,s.count,s.color),'burstParticles')
});
type Registry=typeof registry;
export type EventStep=z.infer<Registry[keyof Registry]['schema']>;
export type EventRecipe={id:string;steps:EventStep[]};
const recipeHeader=z.strictObject({id:nonempty,steps:z.array(z.unknown()).max(100)});
export function actionCatalogue(){
  return Object.entries(registry).map(([id,s])=>({id,description:s.description,schema:z.toJSONSchema(s.schema)}));
}
function specFor(step:unknown){
  if(!step||typeof step!=='object'||!('action'in step)||typeof step.action!=='string'||!Object.hasOwn(registry,step.action))throw Error('Unknown event action');
  const spec=registry[step.action as keyof Registry];
  spec.schema.parse(step);
  return spec;
}
export function validateRecipe(value:unknown,entityIds?:readonly string[]):asserts value is EventRecipe{
  const r=recipeHeader.parse(value);
  for(const raw of r.steps){
    specFor(raw);
    const s=raw as EventStep;
    if('entityId'in s&&entityIds&&!entityIds.includes(s.entityId))throw Error('Unknown entity: '+s.entityId);
  }
}
export class EventRunner{
  private running=false;
  get active(){return this.running;}
  async run(recipe:unknown,port:EventPort,entityIds?:readonly string[]){
    if(this.running)throw Error('Event already running');
    validateRecipe(recipe,entityIds);
    const copy=structuredClone(recipe);
    // Check platform capabilities before any step has side effects.
    for(const s of copy.steps){const spec=specFor(s);if(typeof port[spec.portKey]!=='function')throw Error('Unsupported action on this runtime: '+s.action);}
    this.running=true;
    try{for(const s of copy.steps)await specFor(s).execute(s,port);}
    finally{this.running=false;}
  }
}
