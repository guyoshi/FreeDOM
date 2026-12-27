/** Single authority for event schemas, descriptions, reference traversal and execution. */
import * as z from 'zod';
import {effectSchemas,effectDescriptions} from './effects.ts';
import type {EffectStep} from './effects.ts';
import {conditionSchema,checkConditionBudget,evaluateCondition} from './conditions.ts';
import {ScopedValues} from './scoped.ts';
import {routeSteps} from './event-movement.ts';
import type {RouteStep} from './event-movement.ts';
const nonempty=z.string().min(1).regex(/\S/);
const identifier=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const duration=z.number().int().min(0).max(60000);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const scalarSchema=z.union([z.boolean(),z.string().max(4096),z.number().finite()]);
export type EventValue=z.infer<typeof scalarSchema>;
const choiceSchema=z.strictObject({id:identifier,text:nonempty});
const choiceList=z.array(choiceSchema).min(2).max(12).refine(a=>new Set(a.map(x=>x.id)).size===a.length,'Duplicate choice ID');
export const toastStyles=['info','success','warning','error'] as const;
export type ToastStyle=typeof toastStyles[number];
export type DialogueChoice=z.infer<typeof choiceSchema>;
const stateSchema=z.strictObject({schemaVersion:z.literal(1),values:z.array(z.strictObject({key:identifier,value:scalarSchema})).max(10000).refine(a=>new Set(a.map(x=>x.key)).size===a.length,'Duplicate state key')});
export type EventState=z.infer<typeof stateSchema>;
export type EventOutcome='completed'|'cancelled'|'failed';
export class EventCancelled extends Error{constructor(){super('Event cancelled');this.name='EventCancelled';}}
export interface EventPort {
  showDialogue(speaker:string,text:string,signal?:AbortSignal,entityId?:string):Promise<void>;
  chooseDialogue?(speaker:string,text:string,choices:readonly DialogueChoice[],signal?:AbortSignal,entityId?:string):Promise<string>;
  showPopup?(title:string,text:string,buttonLabel:string,signal?:AbortSignal):Promise<void>;
  confirmPopup?(title:string,text:string,confirmLabel:string,cancelLabel:string,signal?:AbortSignal):Promise<boolean>;
  /** Alert on top of the screen; never blocks the event. */
  showToast?(text:string,style:ToastStyle):void;
  focusCamera(entityId:string,zoom:number,durationMs:number,signal?:AbortSignal):Promise<void>;
  resetCamera(durationMs:number,signal?:AbortSignal):Promise<void>;
  wait(durationMs:number,signal?:AbortSignal):Promise<void>;
  shakeCamera?(durationMs:number,intensity:number,signal?:AbortSignal):Promise<void>;
  flashCamera?(durationMs:number,color:string,signal?:AbortSignal):Promise<void>;
  fadeCamera?(direction:'in'|'out',durationMs:number,color:string,signal?:AbortSignal):Promise<void>;
  setAmbientLight?(color:string,signal?:AbortSignal):Promise<void>;
  burstParticles?(entityId:string,count:number,color:string,signal?:AbortSignal):Promise<void>;
  followCamera?(entityId:string,zoom:number,lerp:number,signal?:AbortSignal):Promise<void>;
  stopCameraFollow?(signal?:AbortSignal):Promise<void>;
  applyEffect?(effect:EffectStep,signal?:AbortSignal):Promise<void>;
  moveTo?(entityId:string,x:number,y:number,wait:boolean,signal?:AbortSignal):Promise<void>;
  moveRoute?(entityId:string,steps:RouteStep[],wait:boolean,signal?:AbortSignal):Promise<void>;
  faceActor?(entityId:string,direction:'up'|'down'|'left'|'right'|'player',signal?:AbortSignal):Promise<void>;
  jumpActor?(entityId:string,signal?:AbortSignal):Promise<void>;
  teleportActor?(entityId:string,x:number,y:number,signal?:AbortSignal):Promise<void>;
  transferPlayer?(sceneId:string,x:number,y:number,signal?:AbortSignal):Promise<void>;
  setCutscene?(enabled:boolean,signal?:AbortSignal):Promise<void>;
  runExtension?(name:string,params:Record<string,EventValue>,signal?:AbortSignal):Promise<void>;
  clearExtensions?(signal?:AbortSignal):Promise<void>;
  finish?(outcome:EventOutcome):Promise<void>|void;
}
type Context={port:EventPort;values:Map<string,EventValue>;signal:AbortSignal;call(id:string):Promise<void>};
function action<S extends z.ZodType>(schema:S,description:string,execute:(s:z.infer<S>,ctx:Context)=>Promise<void>,portKey?:keyof EventPort,references?:(s:z.infer<S>)=>string[]){
  return {schema,description,portKey,execute:(s:unknown,c:Context)=>execute(schema.parse(s),c),references:(s:unknown)=>references?.(schema.parse(s))??[]};
}
/** `{name}` in a shown text is replaced by the event variable; unknown names stay as written. */
const fill=(ctx:Context,text:string)=>text.replace(/\{([\w.-]+)\}/g,(all,key)=>ctx.values.has(key)?String(ctx.values.get(key)):all);
function writeState(ctx:Context,key:string,value:EventValue){
  if(!ctx.values.has(key)&&ctx.values.size>=10000)throw Error('Event state limit exceeded');
  ctx.values.set(key,value);
}
const effectAction=<S extends z.ZodType<EffectStep>>(schema:S,description:string)=>action(schema,description,(s,c)=>c.port.applyEffect!(s,c.signal),'applyEffect');
const cell=z.number().int().min(0).max(100000);
export const faceDirections=['down','up','left','right','player'] as const;
const stepNames=Object.keys(routeSteps) as [RouteStep,...RouteStep[]];
const registry=Object.freeze({
  'move.to':action(z.strictObject({action:z.literal('move.to'),entityId:nonempty,x:cell,y:cell,wait:z.boolean()}),'Walk a character to a cell, around walls. wait=true holds the event until arrival.',(s,c)=>c.port.moveTo!(s.entityId,s.x,s.y,s.wait,c.signal),'moveTo'),
  'move.route':action(z.strictObject({action:z.literal('move.route'),entityId:nonempty,steps:z.array(z.enum(stepNames)).min(1).max(100),wait:z.boolean()}),'Walk a fixed sequence of one-cell steps.',(s,c)=>c.port.moveRoute!(s.entityId,s.steps,s.wait,c.signal),'moveRoute'),
  'move.face':action(z.strictObject({action:z.literal('move.face'),entityId:nonempty,direction:z.enum(faceDirections)}),'Turn a character to a side or towards the player.',(s,c)=>c.port.faceActor!(s.entityId,s.direction,c.signal),'faceActor'),
  'move.jump':action(z.strictObject({action:z.literal('move.jump'),entityId:nonempty}),'A hop in place (surprise, joy).',(s,c)=>c.port.jumpActor!(s.entityId,c.signal),'jumpActor'),
  'move.teleport':action(z.strictObject({action:z.literal('move.teleport'),entityId:nonempty,x:cell,y:cell}),'Place a character on a free cell at once.',(s,c)=>c.port.teleportActor!(s.entityId,s.x,s.y,c.signal),'teleportActor'),
  'map.transfer':action(z.strictObject({action:z.literal('map.transfer'),sceneId:identifier,x:cell,y:cell}),'Take the player to a cell of another map. Must be the final action.',(s,c)=>c.port.transferPlayer!(s.sceneId,s.x,s.y,c.signal),'transferPlayer'),
  'custom.run':action(z.strictObject({action:z.literal('custom.run'),name:z.string().regex(/^[a-z][a-z0-9-]*$/),params:z.record(z.string(),scalarSchema).optional()}),'Run a custom effect from packages/extensions. Write one there when no other action can do it.',(s,c)=>c.port.runExtension!(s.name,s.params??{},c.signal),'runExtension'),
  'custom.clear':action(z.strictObject({action:z.literal('custom.clear')}),'Remove the custom effects left on screen.',(_s,c)=>c.port.clearExtensions!(c.signal),'clearExtensions'),
  'cutscene.set':action(z.strictObject({action:z.literal('cutscene.set'),enabled:z.boolean()}),'Cinema bars and hidden HUD. Ends by itself with the event.',(s,c)=>c.port.setCutscene!(s.enabled,c.signal),'setCutscene'),
  'dialogue.show':action(z.strictObject({action:z.literal('dialogue.show'),speaker:nonempty,text:nonempty,entityId:nonempty.optional()}),'Show dialogue and wait for confirmation. entityId anchors a speech balloon.',(s,c)=>c.port.showDialogue(s.speaker,fill(c,s.text),c.signal,s.entityId),'showDialogue'),
  'dialogue.choose':action(z.strictObject({action:z.literal('dialogue.choose'),speaker:nonempty,text:nonempty,choices:choiceList,storeAs:identifier,entityId:nonempty.optional()}),'Wait for a choice and store its stable ID.',async(s,c)=>{
    const selected=await c.port.chooseDialogue!(s.speaker,fill(c,s.text),s.choices,c.signal,s.entityId);
    if(!s.choices.some(x=>x.id===selected))throw Error('Unknown dialogue choice: '+selected);
    writeState(c,s.storeAs,selected);
  },'chooseDialogue'),
  'popup.show':action(z.strictObject({action:z.literal('popup.show'),title:nonempty,text:nonempty,buttonLabel:nonempty}),'Modal popup with one confirmation button.',(s,c)=>c.port.showPopup!(s.title,fill(c,s.text),s.buttonLabel,c.signal),'showPopup'),
  'popup.confirm':action(z.strictObject({action:z.literal('popup.confirm'),title:nonempty,text:nonempty,confirmLabel:nonempty,cancelLabel:nonempty,storeAs:identifier}),'Yes/no popup; stores true or false.',async(s,c)=>writeState(c,s.storeAs,await c.port.confirmPopup!(s.title,fill(c,s.text),s.confirmLabel,s.cancelLabel,c.signal)===true),'confirmPopup'),
  'toast.show':action(z.strictObject({action:z.literal('toast.show'),text:nonempty,style:z.enum(toastStyles)}),'Alert on top of the HUD that disappears by itself.',async(s,c)=>c.port.showToast!(fill(c,s.text),s.style),'showToast'),
  'state.set':action(z.strictObject({action:z.literal('state.set'),key:identifier,value:scalarSchema}),'Set a portable event variable.',async(s,c)=>writeState(c,s.key,s.value)),
  'event.call':action(z.strictObject({action:z.literal('event.call'),recipeId:identifier}),'Execute a reusable recipe by ID.',(s,c)=>c.call(s.recipeId),undefined,s=>[s.recipeId]),
  'event.if':action(z.strictObject({action:z.literal('event.if'),key:identifier,equals:scalarSchema,then:identifier,else:identifier.optional()}),'Compare a variable by strict equality and call a recipe; missing keys are false.',async(s,c)=>{
    const target=c.values.get(s.key)===s.equals?s.then:s.else;
    if(target)await c.call(target);
  },undefined,s=>s.else?[s.then,s.else]:[s.then]),
  'event.branch':action(z.strictObject({action:z.literal('event.branch'),condition:conditionSchema,then:identifier,else:identifier.optional()}),'Evaluate compound boolean/numeric conditions and execute a referenced recipe.',async(s,c)=>{
    const target=evaluateCondition(s.condition,c.values)?s.then:s.else;
    if(target)await c.call(target);
  },undefined,s=>s.else?[s.then,s.else]:[s.then]),
  'camera.focus':action(z.strictObject({action:z.literal('camera.focus'),entityId:nonempty,zoom:z.number().min(1).max(3),durationMs:duration}),'Focus an entity, zoom and pan.',(s,c)=>c.port.focusCamera(s.entityId,s.zoom,s.durationMs,c.signal),'focusCamera'),
  'camera.follow':action(z.strictObject({action:z.literal('camera.follow'),entityId:nonempty,zoom:z.number().min(1).max(3),lerp:z.number().min(.01).max(1)}),'Follow an entity smoothly until stopped.',(s,c)=>c.port.followCamera!(s.entityId,s.zoom,s.lerp,c.signal),'followCamera'),
  'camera.stop-follow':action(z.strictObject({action:z.literal('camera.stop-follow')}),'Stop the current camera follow.',(_s,c)=>c.port.stopCameraFollow!(c.signal),'stopCameraFollow'),
  'camera.reset':action(z.strictObject({action:z.literal('camera.reset'),durationMs:duration}),'Restore normal camera.',(s,c)=>c.port.resetCamera(s.durationMs,c.signal),'resetCamera'),
  'wait':action(z.strictObject({action:z.literal('wait'),durationMs:duration}),'Wait for presentation time.',(s,c)=>c.port.wait(s.durationMs,c.signal),'wait'),
  'camera.shake':action(z.strictObject({action:z.literal('camera.shake'),durationMs:duration,intensity:z.number().min(0).max(.08)}),'Shake camera with bounded intensity.',(s,c)=>c.port.shakeCamera!(s.durationMs,s.intensity,c.signal),'shakeCamera'),
  'camera.flash':action(z.strictObject({action:z.literal('camera.flash'),durationMs:duration,color}),'Flash camera using an RGB color.',(s,c)=>c.port.flashCamera!(s.durationMs,s.color,c.signal),'flashCamera'),
  'transition.fade':action(z.strictObject({action:z.literal('transition.fade'),direction:z.enum(['in','out']),durationMs:duration,color}),'Fade the current view in or out.',(s,c)=>c.port.fadeCamera!(s.direction,s.durationMs,s.color,c.signal),'fadeCamera'),
  'lighting.ambient':action(z.strictObject({action:z.literal('lighting.ambient'),color}),'Set ambient light color (requires lightable sprites).',(s,c)=>c.port.setAmbientLight!(s.color,c.signal),'setAmbientLight'),
  'daynight.set':effectAction(effectSchemas['daynight.set'],effectDescriptions['daynight.set']),
  'lighting.follow':effectAction(effectSchemas['lighting.follow'],effectDescriptions['lighting.follow']),
  'lighting.shadows':effectAction(effectSchemas['lighting.shadows'],effectDescriptions['lighting.shadows']),
  'scene.transition':effectAction(effectSchemas['scene.transition'],effectDescriptions['scene.transition']),
  'audio.crossfade':effectAction(effectSchemas['audio.crossfade'],effectDescriptions['audio.crossfade']),
  'audio.play':effectAction(effectSchemas['audio.play'],effectDescriptions['audio.play']),
  'audio.stop':effectAction(effectSchemas['audio.stop'],effectDescriptions['audio.stop']),
  'audio.mix':effectAction(effectSchemas['audio.mix'],effectDescriptions['audio.mix']),
  'lighting.point':effectAction(effectSchemas['lighting.point'],effectDescriptions['lighting.point']),
  'lighting.remove':effectAction(effectSchemas['lighting.remove'],effectDescriptions['lighting.remove']),
  'weather.set':effectAction(effectSchemas['weather.set'],effectDescriptions['weather.set']),
  'filter.set':effectAction(effectSchemas['filter.set'],effectDescriptions['filter.set']),
  'material.set':effectAction(effectSchemas['material.set'],effectDescriptions['material.set']),
  'fx.clear':effectAction(effectSchemas['fx.clear'],effectDescriptions['fx.clear']),
  'particles.burst':action(z.strictObject({action:z.literal('particles.burst'),entityId:nonempty,count:z.number().int().min(1).max(100),color}),'Short pooled particle burst at an entity.',(s,c)=>c.port.burstParticles!(s.entityId,s.count,s.color,c.signal),'burstParticles')
});
type Registry=typeof registry;
export type EventStep=z.infer<Registry[keyof Registry]['schema']>;
export type EventRecipe={id:string;steps:EventStep[]};
const recipeHeader=z.strictObject({id:identifier,steps:z.array(z.unknown()).max(100)});
const librarySchema=z.array(recipeHeader).max(500);
/** Menu groups, in the order every editor shows them (same pattern as the Animals event editor). */
export const actionCategories=['Diálogo','Mensagens','Movimento','Fluxo do evento','Variáveis','Câmera e cutscene','Luz e ambiente','Áudio','Sob medida','Outros'] as const;
export type ActionCategory=typeof actionCategories[number];
const groups:Record<string,ActionCategory>={dialogue:'Diálogo',popup:'Mensagens',toast:'Mensagens',event:'Fluxo do evento',wait:'Fluxo do evento',state:'Variáveis',
  custom:'Sob medida',material:'Luz e ambiente',move:'Movimento',map:'Movimento',cutscene:'Câmera e cutscene',camera:'Câmera e cutscene',transition:'Câmera e cutscene',scene:'Câmera e cutscene',lighting:'Luz e ambiente',daynight:'Luz e ambiente',weather:'Luz e ambiente',filter:'Luz e ambiente',fx:'Luz e ambiente',particles:'Luz e ambiente',audio:'Áudio'};
export const categoryOf=(actionId:string):ActionCategory=>groups[actionId.split('.')[0]]??'Outros';
export function actionCatalogue(){
  return Object.entries(registry).map(([id,s])=>({id,category:categoryOf(id),description:s.description,schema:z.toJSONSchema(s.schema)}));
}
function specFor(step:unknown){
  if(!step||typeof step!=='object'||!('action'in step)||typeof step.action!=='string'||!Object.hasOwn(registry,step.action))throw Error('Unknown event action');
  const spec=registry[step.action as keyof Registry];
  if(step.action==='event.branch')checkConditionBudget((step as {condition?:unknown}).condition);
  spec.schema.parse(step);
  return spec;
}
const ending=(action:string)=>action==='scene.transition'||action==='map.transfer';
/** What a "parallel" page may do: nothing that waits for the player or takes the screen. */
const sideBySide=new Set(['toast.show','state.set','wait','custom.run','custom.clear','event.call','event.if','event.branch','move.to','move.route','move.face','move.jump','move.teleport','particles.burst','lighting.ambient','lighting.point','lighting.remove','audio.play','audio.stop','audio.mix','audio.crossfade','weather.set','daynight.set']);
export const parallelSafe=(actionId:string)=>sideBySide.has(actionId);
/** Validates the complete library, all branches and references; rejects cycles and excess expansion. */
function prepare(recipe:unknown,entityIds?:readonly string[],library:unknown=[],port?:EventPort){
  const root=recipeHeader.parse(recipe);
  const items=[root,...librarySchema.parse(library)];
  const recipes=new Map<string,EventRecipe>();
  const entities=entityIds&&new Set(entityIds);
  for(const r of items){
    if(recipes.has(r.id))throw Error('Duplicate recipe: '+r.id);
    for(const [index,raw] of r.steps.entries()){
      specFor(raw);
      const s=raw as EventStep;
      if(ending(s.action)&&index!==r.steps.length-1)throw Error('Scene transition must be the final action');
      if('entityId'in s&&s.entityId!==undefined&&entities&&!entities.has(s.entityId))throw Error('Unknown entity: '+s.entityId);
    }
    recipes.set(r.id,r as EventRecipe);
  }
  const visiting=new Set<string>(), costs=new Map<string,{cost:number;depth:number}>();
  function visit(id:string):{cost:number;depth:number}{
    if(visiting.has(id))throw Error('Recursive event reference: '+id);
    const cached=costs.get(id);if(cached)return cached;
    const r=recipes.get(id);if(!r)throw Error('Unknown recipe: '+id);
    visiting.add(id);
    if(visiting.size>32)throw Error('Event depth limit exceeded');
    let cost=r.steps.length,depth=1;
    for(const s of r.steps){
      const refs=specFor(s).references(s);
      // Conservatively count all branches, including branches not taken.
      for(const ref of refs){
        if(recipes.get(ref)?.steps.some(step=>ending(step.action)))throw Error('Scene transitions must run as direct recipes, not subevents');
        const child=visit(ref);cost+=child.cost;depth=Math.max(depth,child.depth+1);
        if(cost>10000||depth>32)throw Error('Event expansion limit exceeded');
      }
    }
    visiting.delete(id);
    const result={cost,depth};costs.set(id,result);return result;
  }
  for(const id of recipes.keys())visit(id);
  if(port){
    const checked=new Set<string>();
    function capabilities(id:string){
      if(checked.has(id))return;checked.add(id);
      for(const s of recipes.get(id)!.steps){
        const spec=specFor(s);
        if(spec.portKey&&typeof port![spec.portKey]!=='function')throw Error('Unsupported action on this runtime: '+s.action);
        for(const ref of spec.references(s))capabilities(ref);
      }
    }
    capabilities(root.id);
  }
  return {root:root.id,recipes};
}
export function validateRecipe(value:unknown,entityIds?:readonly string[],library:unknown=[]):asserts value is EventRecipe{
  prepare(value,entityIds,library);
}
export class EventRunner{
  private running=false;
  private controller?:AbortController;
  private values:Map<string,EventValue>;
  constructor(saved:unknown={schemaVersion:1,values:[]}){
    this.values=new Map(stateSchema.parse(saved).values.map(x=>[x.key,x.value]));
  }
  /** Another runner over the same variables, for events that run side by side. */
  fork(){const other=new EventRunner();other.values=this.values;return other;}
  /** Variables as page conditions see them. */
  read():ReadonlyMap<string,EventValue>{return this.values;}
  get active(){return this.running;}
  cancel():boolean{if(!this.controller||this.controller.signal.aborted)return false;this.controller.abort(new EventCancelled());return true;}
  snapshot():EventState{return {schemaVersion:1,values:[...this.values].map(([key,value])=>({key,value}))};}
  async run(recipe:unknown,port:EventPort,entityIds?:readonly string[],library:unknown=[],options:{owner?:string;parallel?:boolean}={}){
    if(this.running)throw Error('Event already running');
    const {root,recipes}=prepare(structuredClone(recipe),entityIds,structuredClone(library),port);
    if(options.parallel){
      const seen=new Set<string>(),check=(id:string)=>{if(seen.has(id))return;seen.add(id);for(const s of recipes.get(id)!.steps){
        if(!parallelSafe(s.action))throw Error('Ação não permitida em evento paralelo: '+s.action);
        specFor(s).references(s).forEach(check);}};
      check(root);
    }
    const values=new ScopedValues(this.values,options.owner);
    const controller=new AbortController(),signal=controller.signal;
    const context:Context={port,values,signal,call:async id=>{
      for(const s of recipes.get(id)!.steps){
        signal.throwIfAborted();await specFor(s).execute(s,context);signal.throwIfAborted();
      }
    }};
    this.running=true;this.controller=controller;
    let outcome:EventOutcome='failed';
    try{
      await context.call(root);signal.throwIfAborted();
      outcome='completed';
    }catch(error){outcome=signal.aborted?'cancelled':'failed';throw signal.aborted?signal.reason:error;}
    finally{
      // Keep input locked until adapter cleanup completes. Ports must respect AbortSignal.
      this.controller=undefined;
      try{await port.finish?.(outcome);if(outcome==='completed')values.commit(this.values);}
      finally{this.running=false;}
    }
  }
}
