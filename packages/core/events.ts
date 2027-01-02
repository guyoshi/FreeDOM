/** Single authority for event schemas, descriptions, reference traversal and execution. */
import type {Shop} from './storage.ts';
import {builtinEffects,EFFECT_TARGET} from './builtin-effects.ts';
import * as z from 'zod';
import {effectSchemas,effectDescriptions} from './effects.ts';
import type {EffectStep} from './effects.ts';
import {conditionSchema,checkConditionBudget,evaluateCondition} from './conditions.ts';
import {ScopedValues} from './scoped.ts';
import {routeSteps} from './event-movement.ts';
import {actorAnimations,emotes} from './event-world.ts';
import type {ActorAnimation,Emote} from './event-world.ts';
import type {SceneSpec} from './game.ts';
import {behaviorSchema} from './behavior-schema.ts';
import type {Behavior} from './behavior-schema.ts';
import type {RouteStep} from './event-movement.ts';
import type {GameNotification} from './notifications.ts';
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
export type EventOutcome='completed'|'cancelled'|'failed'|'skipped';
export class EventCancelled extends Error{constructor(){super('Event cancelled');this.name='EventCancelled';}}
/** Player fast-forwarded a skippable cutscene: the event ends cleanly, keeping the state it wrote. */
export class EventSkipped extends Error{constructor(){super('Event skipped');this.name='EventSkipped';}}
export interface EventPort {
  /** Sorteio do anfitrião (o jogo com semente): sem ele, o evento sorteia como sempre. */
  rand?():number;
  showDialogue(speaker:string,text:string,signal?:AbortSignal,entityId?:string,variant?:DialogueVariant):Promise<void>;
  chooseDialogue?(speaker:string,text:string,choices:readonly DialogueChoice[],signal?:AbortSignal,entityId?:string,variant?:DialogueVariant):Promise<string>;
  showPopup?(title:string,text:string,buttonLabel:string,signal?:AbortSignal):Promise<void>;
  confirmPopup?(title:string,text:string,confirmLabel:string,cancelLabel:string,signal?:AbortSignal):Promise<boolean>;
  /** Alert on top of the screen; never blocks the event. */
  showToast?(text:string,style:ToastStyle):void;
  /** Central notification queue: top notice or discovery popup, held
   *  during cutscenes/fades and de-duplicated by key. */
  showNotification?(notice:GameNotification):void;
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
  /** game-hour, game-day, item-<id>, attr-<id>. */
  worldValues?():ReadonlyMap<string,EventValue>;
  setVisible?(targetId:string,visible:boolean,signal?:AbortSignal):Promise<void>;
  createInScene?(spec:SceneSpec,signal?:AbortSignal):Promise<void>;
  removeFromScene?(targetId:string,signal?:AbortSignal):Promise<void>;
  emote?(entityId:string,emote:Emote,durationMs:number,signal?:AbortSignal):Promise<void>;
  animateActor?(entityId:string,animation:ActorAnimation,durationMs:number,signal?:AbortSignal):Promise<void>;
  showImage?(imageId:string,source:string,position:ImagePosition,width:number,signal?:AbortSignal):Promise<void>;
  clearImage?(imageId:string|undefined,signal?:AbortSignal):Promise<void>;
  setHud?(visible:boolean,signal?:AbortSignal):Promise<void>;
  saveGame?(signal?:AbortSignal):Promise<void>;
  freezeNpcs?(frozen:boolean,entityId?:string,signal?:AbortSignal):Promise<void>;
  setBehavior?(entityId:string,behavior:Behavior|null,signal?:AbortSignal):Promise<void>;
  pushActor?(targetId:string,sourceId:string,cells:number,signal?:AbortSignal):Promise<void>;
  controlActor?(entityId:string,signal?:AbortSignal):Promise<void>;
  /** A real shop screen. False: this game cannot sell these, so the dialogue menu is used. */
  openShop?(shop:Shop,signal?:AbortSignal):Promise<boolean>;
  /** Returns the new amount. */
  changeItem?(entityId:string|undefined,item:string,delta:number,signal?:AbortSignal):Promise<number>;
  changeAttribute?(entityId:string|undefined,attribute:string,value:number,relative:boolean,signal?:AbortSignal):Promise<number>;
  startTimer?(timerId:string,seconds:number,eventId:string,repeat:boolean,signal?:AbortSignal):Promise<void>;
  stopTimer?(timerId:string,signal?:AbortSignal):Promise<void>;
  askInput?(title:string,text:string,kind:'text'|'number',limits:{min?:number;max?:number;maxLength:number},signal?:AbortSignal):Promise<string>;
  finish?(outcome:EventOutcome):Promise<void>|void;
}
export const imagePositions=['center','top','bottom','left','right'] as const;
export type ImagePosition=typeof imagePositions[number];
type Context={port:EventPort;values:Map<string,EventValue>;signal:AbortSignal;call(id:string,target?:string):Promise<void>};
function action<S extends z.ZodType>(schema:S,description:string,execute:(s:z.infer<S>,ctx:Context)=>Promise<void>,portKey?:keyof EventPort,references?:(s:z.infer<S>)=>string[]){
  return {schema,description,portKey,execute:(s:unknown,c:Context)=>execute(schema.parse(s),c),references:(s:unknown)=>references?.(schema.parse(s))??[]};
}
/** `{name}` in a shown text is replaced by the event variable; unknown names stay as written. */
/** A named message style and a face of the speaker, when the line asks for them. */
export type DialogueVariant={look?:string;expression?:string};
const variantOf=(s:DialogueVariant)=>s.look||s.expression?{look:s.look,expression:s.expression}:undefined;
const fill=(ctx:Context,text:string)=>text.replace(/\{([\w.-]+)\}/g,(all,key)=>{const v=seen(ctx).get(key);return v===undefined?all:String(v);});
/** Event variables plus what the world knows, read-only. */
function seen(ctx:Context):ReadonlyMap<string,EventValue>{
  const world=ctx.port.worldValues?.();
  const get=(key:string)=>world?.get(key)??ctx.values.get(key)??(key.startsWith('item-')&&world?0:undefined);
  return {get,has:(key:string)=>get(key)!==undefined} as unknown as ReadonlyMap<string,EventValue>;
}
const amount=z.number().int().min(1).max(9999);
/** O sorteio do evento: o do anfitrião quando ele dá um (o jogo com semente dá), senão o comum. */
const random=(c:Context,min:number,max:number)=>min+Math.floor((c.port.rand?.()??Math.random())*(max-min+1));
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
  'dialogue.show':action(z.strictObject({action:z.literal('dialogue.show'),speaker:nonempty,text:nonempty,entityId:nonempty.optional(),look:identifier.optional(),expression:identifier.optional()}),'Show dialogue and wait for confirmation. entityId anchors a speech balloon.',(s,c)=>c.port.showDialogue(fill(c,s.speaker),fill(c,s.text),c.signal,s.entityId,variantOf(s)),'showDialogue'),
  'dialogue.choose':action(z.strictObject({action:z.literal('dialogue.choose'),speaker:nonempty,text:nonempty,choices:choiceList,storeAs:identifier,entityId:nonempty.optional(),look:identifier.optional(),expression:identifier.optional()}),'Wait for a choice and store its stable ID.',async(s,c)=>{
    const selected=await c.port.chooseDialogue!(fill(c,s.speaker),fill(c,s.text),s.choices,c.signal,s.entityId,variantOf(s));
    if(!s.choices.some(x=>x.id===selected))throw Error('Unknown dialogue choice: '+selected);
    writeState(c,s.storeAs,selected);
  },'chooseDialogue'),
  'popup.show':action(z.strictObject({action:z.literal('popup.show'),title:nonempty,text:nonempty,buttonLabel:nonempty}),'Modal popup with one confirmation button.',(s,c)=>c.port.showPopup!(fill(c,s.title),fill(c,s.text),s.buttonLabel,c.signal),'showPopup'),
  'popup.confirm':action(z.strictObject({action:z.literal('popup.confirm'),title:nonempty,text:nonempty,confirmLabel:nonempty,cancelLabel:nonempty,storeAs:identifier}),'Yes/no popup; stores true or false.',async(s,c)=>writeState(c,s.storeAs,await c.port.confirmPopup!(fill(c,s.title),fill(c,s.text),s.confirmLabel,s.cancelLabel,c.signal)===true),'confirmPopup'),
  'toast.show':action(z.strictObject({action:z.literal('toast.show'),text:nonempty,style:z.enum(toastStyles)}),'Alert on top of the HUD that disappears by itself.',async(s,c)=>c.port.showToast!(fill(c,s.text),s.style),'showToast'),
  'notify.top':action(z.strictObject({action:z.literal('notify.top'),key:identifier,title:nonempty,detail:nonempty.optional(),icon:z.string().min(1).max(40).optional()}),'Top notification through the central queue: slides down, stays about 3.5s, never overlaps or repeats while waiting, and waits out cutscenes and fades.',async(s,c)=>c.port.showNotification!({key:s.key,kind:'top',title:fill(c,s.title),detail:s.detail?fill(c,s.detail):undefined,icon:s.icon}),'showNotification'),
  'notify.discovery':action(z.strictObject({action:z.literal('notify.discovery'),key:identifier,title:nonempty,detail:nonempty.optional(),icon:z.string().min(1).max(40).optional(),image:z.string().min(1).max(2_800_000).optional()}),'Important discovery popup through the central queue: centre screen, darkened scene, simulation paused, shown once per key and never during a cutscene or fade.',async(s,c)=>c.port.showNotification!({key:s.key,kind:'discovery',title:fill(c,s.title),detail:s.detail?fill(c,s.detail):undefined,icon:s.icon,image:s.image}),'showNotification'),
  'state.set':action(z.strictObject({action:z.literal('state.set'),key:identifier,value:scalarSchema}),'Set a portable event variable.',async(s,c)=>writeState(c,s.key,s.value)),
  'event.call':action(z.strictObject({action:z.literal('event.call'),recipeId:identifier}),'Execute a reusable recipe by ID.',(s,c)=>c.call(s.recipeId),undefined,s=>[s.recipeId]),
  'effect.run':action(z.strictObject({action:z.literal('effect.run'),effectId:identifier,targetId:identifier.optional()}),'Run a fixed engine effect or a project effect; targetId picks who action effects happen on (default: whoever triggered the event).',(s,c)=>c.call(s.effectId,s.targetId),undefined,s=>[s.effectId]),
  'event.if':action(z.strictObject({action:z.literal('event.if'),key:identifier,equals:scalarSchema,then:identifier,else:identifier.optional()}),'Compare a variable by strict equality and call a recipe; missing keys are false.',async(s,c)=>{
    const target=seen(c).get(s.key)===s.equals?s.then:s.else;
    if(target)await c.call(target);
  },undefined,s=>s.else?[s.then,s.else]:[s.then]),
  'event.branch':action(z.strictObject({action:z.literal('event.branch'),condition:conditionSchema,then:identifier,else:identifier.optional()}),'Evaluate compound boolean/numeric conditions and execute a referenced recipe.',async(s,c)=>{
    const target=evaluateCondition(s.condition,seen(c))?s.then:s.else;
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
  'weather.lightning':effectAction(effectSchemas['weather.lightning'],effectDescriptions['weather.lightning']),
  'filter.set':effectAction(effectSchemas['filter.set'],effectDescriptions['filter.set']),
  'material.set':effectAction(effectSchemas['material.set'],effectDescriptions['material.set']),
  'fx.clear':effectAction(effectSchemas['fx.clear'],effectDescriptions['fx.clear']),
  'particles.burst':action(z.strictObject({action:z.literal('particles.burst'),entityId:nonempty,count:z.number().int().min(1).max(100),color}),'Short pooled particle burst at an entity.',(s,c)=>c.port.burstParticles!(s.entityId,s.count,s.color,c.signal),'burstParticles'),
  // Scene: who and what is on the map.
  'scene.show':action(z.strictObject({action:z.literal('scene.show'),targetId:identifier,visible:z.boolean()}),'Show or hide a character or object of this map (hidden ones do not collide).',(s,c)=>c.port.setVisible!(s.targetId,s.visible,c.signal),'setVisible'),
  'scene.create':action(z.strictObject({action:z.literal('scene.create'),newId:identifier,kind:z.enum(['character','object']),name:z.string().max(100).optional(),model:identifier.optional(),objectType:identifier.optional(),recipeId:identifier.optional(),x:cell,y:cell}),'Create a character (name, model) or object (objectType) near a cell of this map. recipeId runs when the player interacts with it.',(s,c)=>c.port.createInScene!({kind:s.kind,id:s.newId,name:s.name,model:s.model,type:s.objectType,eventId:s.recipeId,x:s.x,y:s.y},c.signal),'createInScene'),
  'scene.remove':action(z.strictObject({action:z.literal('scene.remove'),targetId:identifier}),'Remove a character or object from this map for the rest of the game.',(s,c)=>c.port.removeFromScene!(s.targetId,c.signal),'removeFromScene'),
  'actor.emote':action(z.strictObject({action:z.literal('actor.emote'),entityId:nonempty,emote:z.enum(Object.keys(emotes) as [Emote,...Emote[]]),durationMs:duration}),'Emotion balloon above a character.',(s,c)=>c.port.emote!(s.entityId,s.emote,s.durationMs,c.signal),'emote'),
  'actor.animate':action(z.strictObject({action:z.literal('actor.animate'),entityId:nonempty,animation:z.enum(actorAnimations),durationMs:duration}),'Acting animation: shake, bounce, spin, pulse, fall, march, wave, celebrate, carry, talk or surprise.',(s,c)=>c.port.animateActor!(s.entityId,s.animation,s.durationMs,c.signal),'animateActor'),
  'screen.image':action(z.strictObject({action:z.literal('screen.image'),imageId:identifier,source:z.string().min(1).max(2_800_000),position:z.enum(imagePositions),width:z.number().min(.05).max(1)}),'Picture over the game (data URL or path); width is a fraction of the screen. Stays until screen.clear.',(s,c)=>c.port.showImage!(s.imageId,s.source,s.position,s.width,c.signal),'showImage'),
  'screen.clear':action(z.strictObject({action:z.literal('screen.clear'),imageId:identifier.optional()}),'Remove one picture, or all of them.',(s,c)=>c.port.clearImage!(s.imageId,c.signal),'clearImage'),
  'hud.set':action(z.strictObject({action:z.literal('hud.set'),visible:z.boolean()}),'Show or hide the HUD.',(s,c)=>c.port.setHud!(s.visible,c.signal),'setHud'),
  'game.save':action(z.strictObject({action:z.literal('game.save')}),'Save the game (autosave). Variables written by this event are saved when it ends.',(_s,c)=>c.port.saveGame!(c.signal),'saveGame'),
  // Items and progress.
  'item.give':action(z.strictObject({action:z.literal('item.give'),item:identifier,count:amount,entityId:nonempty.optional()}),'Put items in an inventory (the player by default).',async(s,c)=>{await c.port.changeItem!(s.entityId,s.item,s.count,c.signal);},'changeItem'),
  'item.take':action(z.strictObject({action:z.literal('item.take'),item:identifier,count:amount,entityId:nonempty.optional(),storeAs:identifier.optional()}),'Take items only if there are enough; storeAs receives true or false.',async(s,c)=>{
    const have=await c.port.changeItem!(s.entityId,s.item,0,c.signal),enough=have>=s.count;
    if(enough)await c.port.changeItem!(s.entityId,s.item,-s.count,c.signal);
    if(s.storeAs)writeState(c,s.storeAs,enough);
  },'changeItem'),
  'reward.give':action(z.strictObject({action:z.literal('reward.give'),title:nonempty,items:z.array(z.strictObject({item:identifier,count:amount})).min(1).max(12)}),'Give several items at once and announce them.',async(s,c)=>{
    for(const i of s.items)await c.port.changeItem!(undefined,i.item,i.count,c.signal);
    c.port.showToast?.(fill(c,s.title),'success');
  },'changeItem'),
  'attribute.change':action(z.strictObject({action:z.literal('attribute.change'),attribute:identifier,delta:z.number().int().min(-100000).max(100000),entityId:nonempty.optional(),storeAs:identifier.optional()}),'Damage (negative) or heal (positive) an attribute of the rules, like health.',async(s,c)=>{
    const value=await c.port.changeAttribute!(s.entityId,s.attribute,s.delta,true,c.signal);if(s.storeAs)writeState(c,s.storeAs,value);
  },'changeAttribute'),
  'attribute.set':action(z.strictObject({action:z.literal('attribute.set'),attribute:identifier,value:z.number().int().min(0).max(100000),entityId:nonempty.optional()}),'Set an attribute to a value.',async(s,c)=>{await c.port.changeAttribute!(s.entityId,s.attribute,s.value,false,c.signal);},'changeAttribute'),
  'quest.start':action(z.strictObject({action:z.literal('quest.start'),questId:identifier,title:nonempty}),'Start a mission: variable quest-<id> becomes "active".',async(s,c)=>{writeState(c,'quest-'+s.questId,'active');c.port.showToast?.('Nova missão: '+fill(c,s.title),'info');}),
  'quest.task':action(z.strictObject({action:z.literal('quest.task'),questId:identifier,taskId:identifier,done:z.boolean()}),'Mark a mission step: variable quest-<id>.<task>.',async(s,c)=>writeState(c,'quest-'+s.questId+'.'+s.taskId,s.done)),
  'quest.finish':action(z.strictObject({action:z.literal('quest.finish'),questId:identifier,title:nonempty,result:z.enum(['done','failed'])}),'End a mission as done or failed.',async(s,c)=>{writeState(c,'quest-'+s.questId,s.result);c.port.showToast?.((s.result==='done'?'Missão concluída: ':'Missão falhou: ')+fill(c,s.title),s.result==='done'?'success':'warning');}),
  'unlock.set':action(z.strictObject({action:z.literal('unlock.set'),unlockId:identifier,unlocked:z.boolean()}),'Unlock a feature: variable unlock-<id>, usable in page conditions.',async(s,c)=>writeState(c,'unlock-'+s.unlockId,s.unlocked)),
  'shop.open':action(z.strictObject({action:z.literal('shop.open'),title:nonempty,currency:identifier,offers:z.array(z.strictObject({item:identifier,name:nonempty,price:amount,count:amount})).min(1).max(11)}),'Shop. With project.economy (currency and items from it) it opens the shop screen; otherwise an inventory item is the money.',async(s,c)=>{
    if(c.port.openShop&&await c.port.openShop({title:fill(c,s.title),currency:s.currency,offers:s.offers.map(o=>({...o,name:fill(c,o.name)}))},c.signal))return;
    let notice='';
    for(let turn=0;turn<200;turn++){
      const money=await c.port.changeItem!(undefined,s.currency,0,c.signal);
      const picked=await c.port.chooseDialogue!(fill(c,s.title),`${notice}Você tem ${money} ${s.currency}.`,[...s.offers.map((o,i)=>({id:'offer-'+i,text:`${fill(c,o.name)}${o.count>1?' ×'+o.count:''} — ${o.price}`})),{id:'leave',text:'Sair'}],c.signal);
      const offer=s.offers[Number(picked.replace('offer-',''))];if(picked==='leave'||!offer)return;
      if(money<offer.price){notice='Dinheiro insuficiente. ';continue;}
      await c.port.changeItem!(undefined,s.currency,-offer.price,c.signal);await c.port.changeItem!(undefined,offer.item,offer.count,c.signal);
      notice=`Comprou ${fill(c,offer.name)}. `;
    }
  },'changeItem'),
  // Extra logic.
  'flow.repeat':action(z.strictObject({action:z.literal('flow.repeat'),recipeId:identifier,times:z.number().int().min(1).max(50)}),'Run another event several times.',async(s,c)=>{for(let i=0;i<s.times;i++)await c.call(s.recipeId);},undefined,s=>[s.recipeId]),
  'flow.random':action(z.strictObject({action:z.literal('flow.random'),recipes:z.array(identifier).min(1).max(12)}),'Run one of these events, picked at random.',(s,c)=>c.call(s.recipes[random(c,0,s.recipes.length-1)]),undefined,s=>s.recipes),
  'random.number':action(z.strictObject({action:z.literal('random.number'),min:z.number().int().min(-100000).max(100000),max:z.number().int().min(-100000).max(100000),storeAs:identifier}),'Store a random whole number between min and max.',async(s,c)=>writeState(c,s.storeAs,random(c,Math.min(s.min,s.max),Math.max(s.min,s.max)))),
  'state.math':action(z.strictObject({action:z.literal('state.math'),key:identifier,op:z.enum(['add','subtract','multiply','divide','remainder','min','max']),value:z.number().finite(),from:identifier.optional()}),'Arithmetic on a variable (missing is 0). "from" uses another variable instead of value.',async(s,c)=>{
    const a=Number(c.values.get(s.key)??0),b=s.from?Number(seen(c).get(s.from)??0):s.value;
    const result={add:a+b,subtract:a-b,multiply:a*b,divide:a/b,remainder:a%b,min:Math.min(a,b),max:Math.max(a,b)}[s.op];
    if(!Number.isFinite(result))throw Error('Conta inválida em '+s.key);
    writeState(c,s.key,result);
  }),
  'timer.start':action(z.strictObject({action:z.literal('timer.start'),timerId:identifier,seconds:z.number().int().min(1).max(86400),recipeId:identifier,repeat:z.boolean()}),'Run an event after some seconds of play (repeat keeps running it). Saved with the game.',(s,c)=>c.port.startTimer!(s.timerId,s.seconds,s.recipeId,s.repeat,c.signal),'startTimer'),
  'timer.stop':action(z.strictObject({action:z.literal('timer.stop'),timerId:identifier}),'Cancel a timer.',(s,c)=>c.port.stopTimer!(s.timerId,c.signal),'stopTimer'),
  'input.text':action(z.strictObject({action:z.literal('input.text'),title:nonempty,text:nonempty,maxLength:z.number().int().min(1).max(100),storeAs:identifier}),'Ask the player to type a name or text.',async(s,c)=>writeState(c,s.storeAs,(await c.port.askInput!(fill(c,s.title),fill(c,s.text),'text',{maxLength:s.maxLength},c.signal)).slice(0,s.maxLength)),'askInput'),
  'input.number':action(z.strictObject({action:z.literal('input.number'),title:nonempty,text:nonempty,min:z.number().int(),max:z.number().int(),storeAs:identifier}),'Ask the player for a whole number.',async(s,c)=>{
    const value=Math.round(Number(await c.port.askInput!(fill(c,s.title),fill(c,s.text),'number',{min:s.min,max:s.max,maxLength:16},c.signal)));
    writeState(c,s.storeAs,Math.max(s.min,Math.min(s.max,Number.isFinite(value)?value:s.min)));
  },'askInput'),
  'npc.behavior':action(z.strictObject({action:z.literal('npc.behavior'),entityId:nonempty,behavior:z.enum(['default',...behaviorSchema.shape.type.options]),radius:z.number().int().min(1).max(20).optional()}),'Change how a character acts on its own (flee, follow, wander...); default restores it.',(s,c)=>c.port.setBehavior!(s.entityId,s.behavior==='default'?null:{type:s.behavior,...(s.radius?{radius:s.radius}:{})},c.signal),'setBehavior'),
  'npc.freeze':action(z.strictObject({action:z.literal('npc.freeze'),frozen:z.boolean(),entityId:nonempty.optional()}),'Pause or resume the autonomous behaviour of one NPC, or of all.',(s,c)=>c.port.freezeNpcs!(s.frozen,s.entityId,c.signal),'freezeNpcs'),
  'control.set':action(z.strictObject({action:z.literal('control.set'),entityId:nonempty}),'Take control of another character of this map (games with a controlled character).',(s,c)=>c.port.controlActor!(s.entityId,c.signal),'controlActor'),
  'move.push':action(z.strictObject({action:z.literal('move.push'),targetId:nonempty,sourceId:nonempty,cells:z.number().int().min(1).max(10)}),'Push a character (or the player) away from another.',(s,c)=>c.port.pushActor!(s.targetId,s.sourceId,s.cells,c.signal),'pushActor')
});
type Registry=typeof registry;
export type EventStep=z.infer<Registry[keyof Registry]['schema']>;
export type EventRecipe={id:string;steps:EventStep[];/** The player may skip it (a short cutscene). */skippable?:boolean};
const recipeHeader=z.strictObject({id:identifier,steps:z.array(z.unknown()).max(100),skippable:z.boolean().optional()});
const librarySchema=z.array(recipeHeader).max(500);
/** Menu groups, in the order every editor shows them (same pattern as the Animals event editor). */
export const actionCategories=['Diálogo','Mensagens','Movimento','Cena','Itens e progresso','Fluxo do evento','Variáveis','Câmera e cutscene','Luz e ambiente','Áudio','Sob medida','Outros'] as const;
export type ActionCategory=typeof actionCategories[number];
const groups:Record<string,ActionCategory>={effect:'Luz e ambiente',dialogue:'Diálogo',popup:'Mensagens',toast:'Mensagens',notify:'Mensagens',event:'Fluxo do evento',wait:'Fluxo do evento',state:'Variáveis',
  custom:'Sob medida',control:'Movimento',scene:'Cena',actor:'Cena',screen:'Cena',hud:'Cena',game:'Cena',item:'Itens e progresso',reward:'Itens e progresso',attribute:'Itens e progresso',quest:'Itens e progresso',unlock:'Itens e progresso',shop:'Itens e progresso',flow:'Fluxo do evento',random:'Variáveis',timer:'Fluxo do evento',input:'Mensagens',npc:'Movimento',material:'Luz e ambiente',move:'Movimento',map:'Movimento',cutscene:'Câmera e cutscene',camera:'Câmera e cutscene',transition:'Câmera e cutscene',lighting:'Luz e ambiente',daynight:'Luz e ambiente',weather:'Luz e ambiente',filter:'Luz e ambiente',fx:'Luz e ambiente',particles:'Luz e ambiente',audio:'Áudio'};
export const categoryOf=(actionId:string):ActionCategory=>actionId==='scene.transition'?'Câmera e cutscene':groups[actionId.split('.')[0]]??'Outros';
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
const sideBySide=new Set(['effect.run','toast.show','notify.top','state.set','wait','custom.run','custom.clear','event.call','event.if','event.branch','move.to','move.route','move.face','move.jump','move.teleport','particles.burst','lighting.ambient','lighting.point','lighting.remove','audio.play','audio.stop','audio.mix','audio.crossfade','weather.set','daynight.set','scene.show','scene.create','scene.remove','actor.emote','actor.animate','screen.image','screen.clear','hud.set','item.give','item.take','attribute.change','attribute.set','quest.start','quest.task','quest.finish','unlock.set','flow.repeat','flow.random','random.number','state.math','timer.start','timer.stop','npc.behavior','npc.freeze','move.push']);
export const parallelSafe=(actionId:string)=>sideBySide.has(actionId);
/** Validates the complete library, all branches and references; rejects cycles and excess expansion. */
function prepare(recipe:unknown,entityIds?:readonly string[],library:unknown=[],port?:EventPort){
  const root=recipeHeader.parse(recipe);
  const items=[root,...librarySchema.parse(library)];
  const recipes=new Map<string,EventRecipe>();
  const entities=entityIds&&new Set(entityIds);
  // Characters that events create may be used by the steps that follow.
  if(entities)for(const r of items)for(const s of r.steps as Record<string,unknown>[])if(s?.action==='scene.create'&&typeof s.newId==='string')entities.add(s.newId);
  for(const r of items){
    if(recipes.has(r.id))throw Error('Duplicate recipe: '+r.id);
    for(const [index,raw] of r.steps.entries()){
      specFor(raw);
      const s=raw as EventStep;
      if(ending(s.action)&&index!==r.steps.length-1)throw Error('Scene transition must be the final action');
      if('entityId'in s&&s.entityId!==undefined&&s.entityId!==EFFECT_TARGET&&entities&&!entities.has(s.entityId))throw Error('Unknown entity: '+s.entityId);
    }
    recipes.set(r.id,r as EventRecipe);
  }
  // Fixed effects are always available; a project recipe with the same ID wins.
  for(const e of builtinEffects)if(!recipes.has(e.id))recipes.set(e.id,{id:e.id,steps:e.steps as unknown as EventStep[]});
  const visiting=new Set<string>(), costs=new Map<string,{cost:number;depth:number}>();
  function visit(id:string):{cost:number;depth:number}{
    if(visiting.has(id))throw Error('Recursive event reference: '+id);
    const cached=costs.get(id);if(cached)return cached;
    const r=recipes.get(id);if(!r)throw Error('Unknown recipe: '+id);
    visiting.add(id);
    if(visiting.size>32)throw Error('Event depth limit exceeded');
    let cost=r.steps.length,depth=1;
    for(const s of r.steps){
      const refs=specFor(s).references(s),times=s.action==='flow.repeat'?s.times:1;
      // Conservatively count all branches, including branches not taken.
      for(const ref of refs){
        if(recipes.get(ref)?.steps.some(step=>ending(step.action)))throw Error('Scene transitions must run as direct recipes, not subevents');
        const child=visit(ref);cost+=child.cost*times;depth=Math.max(depth,child.depth+1);
        if(cost>10000||depth>32)throw Error('Event expansion limit exceeded');
      }
    }
    visiting.delete(id);
    const result={cost,depth};costs.set(id,result);return result;
  }
  for(const id of recipes.keys())visit(id);
  // Started later, not nested: they only have to exist.
  for(const r of recipes.values())for(const s of r.steps)if((s.action==='timer.start'||s.action==='scene.create')&&s.recipeId&&!recipes.has(s.recipeId))throw Error('Unknown recipe: '+s.recipeId);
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
function bindTarget(step:EventStep,target?:string):EventStep{
  const s=step as unknown as Record<string,unknown>;
  if(s.entityId!==EFFECT_TARGET&&s.targetId!==EFFECT_TARGET)return step;
  if(!target)throw Error('Este efeito precisa de um alvo: escolha em quem rodar.');
  return {...s,...(s.entityId===EFFECT_TARGET?{entityId:target}:{}),...(s.targetId===EFFECT_TARGET?{targetId:target}:{})} as unknown as EventStep;
}
export function validateRecipe(value:unknown,entityIds?:readonly string[],library:unknown=[]):asserts value is EventRecipe{
  prepare(value,entityIds,library);
}
export class EventRunner{
  private running=false;
  private controller?:AbortController;
  private skipping=false;
  private skippable=false;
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
  /** Can this running event be skipped right now (a skippable cutscene, not yet skipped)? */
  get canSkip(){return this.running&&this.skippable&&!this.skipping&&!!this.controller&&!this.controller.signal.aborted;}
  /** Fast-forward a skippable cutscene: it ends as completed (state kept) and the adapter cleans the screen. */
  skip():boolean{if(!this.canSkip)return false;this.skipping=true;this.controller!.abort(new EventSkipped());return true;}
  snapshot():EventState{return {schemaVersion:1,values:[...this.values].map(([key,value])=>({key,value}))};}
  async run(recipe:unknown,port:EventPort,entityIds?:readonly string[],library:unknown=[],options:{owner?:string;parallel?:boolean}={}){
    if(this.running)throw Error('Event already running');
    const {root,recipes}=prepare(structuredClone(recipe),entityIds,structuredClone(library),port);
    this.skipping=false;this.skippable=!!recipes.get(root)?.skippable;
    if(options.parallel){
      const seen=new Set<string>(),check=(id:string)=>{if(seen.has(id))return;seen.add(id);for(const s of recipes.get(id)!.steps){
        if(!parallelSafe(s.action))throw Error('Ação não permitida em evento paralelo: '+s.action);
        specFor(s).references(s).forEach(check);}};
      check(root);
    }
    const values=new ScopedValues(this.values,options.owner);
    const controller=new AbortController(),signal=controller.signal;
    const invoke=async(id:string,target?:string):Promise<void>=>{
      const context:Context={port,values,signal,call:(next,to)=>invoke(next,to??target)};
      for(const step of recipes.get(id)!.steps){
        signal.throwIfAborted();const s=bindTarget(step,target);await specFor(s).execute(s,context);signal.throwIfAborted();
      }
    };
    // Action effects fall on whoever triggered the event, unless the step names someone.
    const owner=options.owner&&!options.owner.startsWith('timer-')?options.owner:undefined;
    this.running=true;this.controller=controller;
    let outcome:EventOutcome='failed';
    try{
      await invoke(root,owner);signal.throwIfAborted();
      outcome='completed';
    }catch(error){
      // Skipping ends cleanly: the adapter restores the screen and the state written so far is kept.
      const skipped=signal.aborted&&signal.reason instanceof EventSkipped;
      outcome=skipped?'skipped':signal.aborted?'cancelled':'failed';
      if(!skipped)throw signal.aborted?signal.reason:error;
    }
    finally{
      // Keep input locked until adapter cleanup completes. Ports must respect AbortSignal.
      this.controller=undefined;
      try{await port.finish?.(outcome);if(outcome==='completed'||outcome==='skipped')values.commit(this.values);}
      finally{this.running=false;this.skipping=false;this.skippable=false;}
    }
  }
}
