import Phaser from 'phaser';
import {audioManifestSchema,effectLimits,parseEffect} from '../core/effects.ts';
import type {EffectStep} from '../core/effects.ts';
import {Visuals} from './visuals.ts';
import {gameDayClock} from './day-clock.ts';
import {gameMixer} from './audio-mixer.ts';
import {cameraShader,isCustomShader} from './shaders.ts';
import {transitionScene} from './scene-transition.ts';
import {daylight,OccluderGrid,shadowWedges} from '../core/lighting.ts';
import type {Vec} from '../core/lighting.ts';
export type EffectsOptions={entityPosition?:(id:string)=>Vec|undefined,occluders?:OccluderGrid};
/** Call once in preload; the JSON is portable and sources belong to the game. */
export function preloadCues(scene:Phaser.Scene,manifest:unknown){
 const {cues}=audioManifestSchema.parse(manifest);
 for(const cue of cues)if(!scene.cache.audio.exists(cue.id))scene.load.audio(cue.id,cue.sources);
}
const rgb=(hex:string)=>Phaser.Display.Color.HexStringToColor(hex).color;
/** Owns only the resources it creates; scene shutdown releases them. No global removeAll. */
export class Effects {
 readonly visuals:Visuals;
 private litObjects=new Set<Phaser.GameObjects.GameObject>();
 private lightingActive=false;
 private lights=new Map<string,Phaser.GameObjects.Light>();
 private mixer;
 private bindings=new Map<string,{entityId:string,offsetX:number,offsetY:number}>();
 private clock;
 private shadowOpacity=0;
 private shadows?:Phaser.GameObjects.Graphics;
 private lastShadow=0;
 private shadowKey='';
 private lastAmbient='';
 private tick=(_time:number,delta:number)=>{
  if(this.clock.hour!==undefined&&this.scene.game.renderer.type===Phaser.WEBGL){const color=daylight(this.clock.hour);if(color!==this.lastAmbient){this.enableLighting();this.lastAmbient=color;void this.visuals.ambient(color);}}
  for(const [id,b] of this.bindings){const p=this.options.entityPosition?.(b.entityId),light=this.lights.get(id);if(light){light.setVisible(!!p);if(p)light.setPosition(p.x+b.offsetX,p.y+b.offsetY);}}
  this.lastShadow+=delta;if(this.lastShadow>=1000/effectLimits.shadowHz){this.lastShadow=0;this.drawShadows();}
 };
 private drawShadows(){
  if(!this.shadows||!this.options.occluders||!this.shadowOpacity)return;
  const key=[...this.lights.values()].map(l=>[Math.round(l.x),Math.round(l.y),l.radius,l.intensity,l.visible].join(':')).join('|')+'|'+this.shadowOpacity;
  if(key===this.shadowKey)return;this.shadowKey=key;this.shadows.clear();
  for(const l of this.lights.values())if(l.visible&&l.intensity>0){
   this.shadows.fillStyle(0x0b1021,this.shadowOpacity*Math.min(1,l.intensity));
   for(const polygon of shadowWedges(this.options.occluders,l,Math.min(l.radius,this.options.occluders.tileSize*128),effectLimits.shadowRays))this.shadows.fillPoints(polygon.map(p=>new Phaser.Math.Vector2(p.x,p.y)),true);
  }
 }
 private weather?:Phaser.GameObjects.Particles.ParticleEmitter;
 private filter?:Phaser.Filters.Controller;
 constructor(private scene:Phaser.Scene,private options:EffectsOptions={}){
  this.visuals=new Visuals(scene);this.mixer=gameMixer(scene);this.clock=gameDayClock(scene.game);
  scene.events.on(Phaser.Scenes.Events.UPDATE,this.tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{scene.events.off(Phaser.Scenes.Events.UPDATE,this.tick);this.release();this.mixer.releaseOwner(scene);});
 }
 private webgl(){if(this.scene.game.renderer.type!==Phaser.WEBGL)throw Error('Este efeito requer WebGL.');}
 /** Phaser 4.3 implements Lighting on Shapes; its generated d.ts omits the mixin. */
 lightable<T extends Phaser.GameObjects.GameObject>(object:T):T{
  if(this.scene.game.renderer.type===Phaser.WEBGL){const target=object as T&{setLighting?:(value:boolean)=>unknown};if(!target.setLighting)throw Error('Objeto não aceita iluminação.');this.litObjects.add(object);if(this.lightingActive)target.setLighting(true);object.once(Phaser.GameObjects.Events.DESTROY,()=>this.litObjects.delete(object));}
  return object;
 }
 private enableLighting(){this.webgl();if(!this.lightingActive){this.lightingActive=true;for(const o of this.litObjects)(o as Phaser.GameObjects.GameObject&{setLighting:(v:boolean)=>unknown}).setLighting(true);}}
 async ambient(color:string){this.clock.clear();this.lastAmbient='';this.enableLighting();await this.visuals.ambient(color);}
 private resetLighting(){if(!this.lightingActive)return;this.lightingActive=false;for(const o of this.litObjects)(o as Phaser.GameObjects.GameObject&{setLighting:(v:boolean)=>unknown}).setLighting(false);}
 get stats(){return {sounds:this.mixer.count,lights:this.lights.size,weatherParticles:this.weather?.getAliveParticleCount()??0,filters:Number(!!this.filter),hour:this.clock.hour,shadowCells:this.shadowOpacity?this.options.occluders?.count??0:0};}
 private removeLight(id:string){this.bindings.delete(id);const light=this.lights.get(id);if(light){this.scene.lights.removeLight(light);this.lights.delete(id);}}
 private removeFilter(){if(this.filter){this.scene.cameras.main?.filters?.external?.remove(this.filter);this.filter=undefined;}}
 private removeWeather(){this.weather?.destroy();this.weather=undefined;}
 private release(){for(const id of this.lights.keys())this.removeLight(id);this.lastAmbient='';this.shadowOpacity=0;this.shadowKey='';this.shadows?.destroy();this.shadows=undefined;this.removeWeather();this.removeFilter();}
 async apply(raw:EffectStep,signal?:AbortSignal){
  signal?.throwIfAborted();const e=parseEffect(raw);
  switch(e.action){
   case 'audio.play':this.mixer.play(this.scene,e);break;
   case 'audio.stop':this.mixer.stop(e.soundId);break;
   case 'audio.mix':this.mixer.setMix(e.bus,e.volume);break;
   case 'audio.crossfade':await this.mixer.crossfade(this.scene,e,signal);break;
   case 'scene.transition':await transitionScene(this.scene,e.sceneId,e.durationMs,e.style,signal);break;
   case 'daynight.set':{
    this.enableLighting();this.clock.set(e.enabled,e.startHour,e.dayLengthMs);
    this.lastAmbient=daylight(e.startHour);await this.visuals.ambient(this.lastAmbient);break;
   }
   case 'lighting.follow':{
    const p=this.options.entityPosition?.(e.entityId);if(!p)throw Error('Entidade não encontrada: '+e.entityId);
    await this.apply({action:'lighting.point',lightId:e.lightId,x:p.x+e.offsetX,y:p.y+e.offsetY,radius:e.radius,color:e.color,intensity:e.intensity},signal);
    this.bindings.set(e.lightId,{entityId:e.entityId,offsetX:e.offsetX,offsetY:e.offsetY});break;
   }
   case 'lighting.shadows':{
    this.webgl();if(e.enabled&&!this.options.occluders)throw Error('Cena sem camada de oclusores configurada.');
    this.shadowOpacity=e.enabled?e.opacity:0;this.shadowKey='';
    if(!this.shadowOpacity){this.shadows?.destroy();this.shadows=undefined;}else{this.shadows??=this.scene.add.graphics().setDepth(80);this.drawShadows();}
    break;
   }
   case 'lighting.point':{
    this.webgl();this.bindings.delete(e.lightId);
    const existing=this.lights.get(e.lightId);
    if(existing){existing.setVisible(true).setPosition(e.x,e.y).setRadius(e.radius).setColor(rgb(e.color)).setIntensity(e.intensity);break;}
    if(!this.lightingActive){this.enableLighting();await this.visuals.ambient(this.clock.hour===undefined?'#ffffff':daylight(this.clock.hour));}
    if(this.lights.size>=Math.min(effectLimits.lights,this.scene.lights.maxLights))throw Error('Limite de luzes atingido.');
    this.lights.set(e.lightId,this.visuals.pointLight(e.x,e.y,e.radius,e.color,e.intensity));break;
   }
   case 'lighting.remove':this.removeLight(e.lightId);break;
   case 'weather.set':{
    this.removeWeather();if(e.weather==='none'||e.intensity===0)break;
    const rain=e.weather==='rain',snow=e.weather==='snow';
    const key='freedom:weather:'+e.weather;
    if(!this.scene.textures.exists(key)){
      const g=this.scene.make.graphics({x:0,y:0});g.fillStyle(rain?0xb7d9ed:snow?0xffffff:0xe8cba1);
      if(rain)g.fillRect(0,0,2,12);else g.fillCircle(3,3,snow?3:2);
      g.generateTexture(key,rain?2:6,rain?12:6);g.destroy();
    }
    const {width,height}=this.scene.cameras.main;
    const speed=rain?370:snow?54:36;
    this.weather=this.scene.add.particles(0,0,key,{x:{min:0,max:width},y:-12,
      speedX:{min:-30,max:10},speedY:{min:speed,max:speed*1.3},
      lifespan:Math.min(12000,(height+24)/speed*1000),frequency:Math.max(14,Math.round(100/e.intensity)),
      quantity:rain?4:2,alpha:{start:.75,end:.25},maxParticles:effectLimits.weatherParticles,maxAliveParticles:effectLimits.weatherParticles});
    this.weather.setDepth(200).setScrollFactor(0);break;
   }
   case 'filter.set':{
    if(e.filter==='none'||e.strength===0){this.removeFilter();break;}
    this.webgl();this.removeFilter();const list=this.scene.cameras.main.filters.external;
    if(isCustomShader(e.filter)){this.filter=cameraShader(this.scene,e.filter,e.strength);break;}
    switch(e.filter){
      case 'vignette':this.filter=list.addVignette(.5,.5,.75,e.strength);break;
      case 'grayscale':{const f=list.addColorMatrix();f.colorMatrix.grayscale(e.strength);this.filter=f;break;}
      case 'sepia':{const f=list.addColorMatrix();f.colorMatrix.sepia();f.colorMatrix.alpha=e.strength;this.filter=f;break;}
      case 'pixelate':this.filter=list.addPixelate(e.strength*8);break;
      case 'blur':this.filter=list.addBlur(0,2,2,e.strength*2);break;
      case 'bloom':{const pf=list.addParallelFilters();pf.top.addThreshold(.55,1);pf.top.addBlur(0,2,2,1.2);pf.blend.blendMode=Phaser.BlendModes.ADD;pf.blend.amount=e.strength;this.filter=pf;break;}
      case 'barrel':this.filter=list.addBarrel(1+e.strength*.22);break;
      case 'bokeh':this.filter=list.addBokeh(.5,e.strength,.2);break;
    }break;
   }
   case 'fx.clear':this.release();this.clock.clear();this.mixer.clear();this.visuals.resetTransient();if(this.lightingActive){await this.visuals.ambient('#ffffff');this.resetLighting();}break;
  }
 }
}
