import Phaser from 'phaser';
import {audioManifestSchema,effectLimits,parseEffect,shaderKinds} from '../core/effects.ts';
type ShaderKind=typeof shaderKinds[number];
import type {EffectStep} from '../core/effects.ts';
import {Visuals} from './visuals.ts';
import {gameDayClock} from './day-clock.ts';
import {playerPrefs} from './prefs.ts';
import {gameMixer} from './audio-mixer.ts';
import {customFilter,isCustomShader} from './shaders.ts';
import {applyMaterial,maskedFilter} from './materials.ts';
import {LAYER} from './layers.ts';
import {shadowMap} from '../core/shadow-map.ts';
import {transitionScene} from './scene-transition.ts';
import {daylight,OccluderGrid} from '../core/lighting.ts';
import {BOLT_LAYERS,boltFork,boltPoints,boltRibbon,lightningPlan} from '../core/lightning.ts';
import type {Vec} from '../core/lighting.ts';
import {wiringAll,type Wiring} from './module-wiring.ts';
export type EffectsOptions={entityPosition?:(id:string)=>Vec|undefined,occluders?:OccluderGrid,
 /** Game objects behind an entity or object ID, for material.set. */
 targets?:(id:string)=>Phaser.GameObjects.GameObject[],
 /** When present, `daynight.set` with sync hands the clock to the game and returns its hour. */
 syncClock?:(enabled:boolean,startHour:number,dayLengthMs:number)=>number,
 /** Módulos ligados no projeto: subsistema desligado não é criado nem alimentado. */
 wiring?:Partial<Wiring>};
let serial=0;
/** Call once in preload; the JSON is portable and sources belong to the game. */
export function preloadCues(scene:Phaser.Scene,manifest:unknown){
 const {cues}=audioManifestSchema.parse(manifest);
 for(const cue of cues)if(!scene.cache.audio.exists(cue.id))scene.load.audio(cue.id,cue.sources);
}
const rgb=(hex:string)=>Phaser.Display.Color.HexStringToColor(hex).color;
/** Owns only the resources it creates; scene shutdown releases them. No global removeAll. */
export class Effects {
 readonly visuals:Visuals;
 /** Módulos ligados neste projeto (vem da seleção do workspace). */
 private wiring:Wiring;
 private litObjects=new Set<Phaser.GameObjects.GameObject>();
 private lightingActive=false;
 private lights=new Map<string,Phaser.GameObjects.Light>();
 private mixer;
 private bindings=new Map<string,{entityId:string,offsetX:number,offsetY:number}>();
 private clock;
 private shadowOpacity=0;
 private shadows?:Phaser.GameObjects.Image;
 private shadowTexture='freedom:shadow:'+serial++;
 private ambientColor='#ffffff';
 private lightColors=new Map<string,string>();
 private materials=new Map<string,()=>void>();
 private disposeMask?:()=>void;
 private lastShadow=0;
 private shadowKey='';
 private lastAmbient='';
 private tick=(_time:number,delta:number)=>{
  if(this.wiring.lighting&&this.clock.hour!==undefined&&this.scene.game.renderer.type===Phaser.WEBGL){const color=daylight(this.clock.hour);if(color!==this.lastAmbient){this.enableLighting();this.lastAmbient=color;this.ambientColor=color;void this.visuals.ambient(color);}}
  for(const [id,b] of this.bindings){const p=this.options.entityPosition?.(b.entityId),light=this.lights.get(id);if(light){light.setVisible(!!p);if(p)light.setPosition(p.x+b.offsetX,p.y+b.offsetY);}}
  this.stormTick(delta);
  if(this.wiring.lighting){this.lastShadow+=delta;if(this.lastShadow>=1000/effectLimits.shadowHz){this.lastShadow=0;this.drawShadows();}}
 };
 private drawShadows(){
  const grid=this.options.occluders;if(!grid||!this.shadowOpacity)return;
  const camera=this.scene.cameras.main,view=camera.worldView;if(!view.width)return;
  // Coarse cells are upscaled with linear filtering; a margin covers camera motion between updates.
  const cell=Math.max(8,Math.ceil(Math.sqrt(view.width*view.height/24000))),margin=64;
  const x=Math.floor((view.x-margin)/cell)*cell,y=Math.floor((view.y-margin)/cell)*cell;
  const lights=[...this.lights].filter(([,l])=>l.visible&&l.intensity>0).map(([id,l])=>({x:l.x,y:l.y,radius:l.radius,intensity:l.intensity,color:this.lightColors.get(id)??'#ffffff'}));
  const key=JSON.stringify([x,y,Math.round(view.width),Math.round(view.height),this.ambientColor,this.shadowOpacity,lights.map(l=>[Math.round(l.x/2),Math.round(l.y/2),l.radius,l.intensity,l.color])]);
  if(key===this.shadowKey)return;this.shadowKey=key;
  const map=shadowMap(grid,lights,{x,y,width:view.width+margin*2,height:view.height+margin*2},{opacity:this.shadowOpacity,ambient:this.ambientColor,cell,rays:effectLimits.shadowRays});
  const textures=this.scene.textures;
  let texture=textures.exists(this.shadowTexture)?textures.get(this.shadowTexture) as Phaser.Textures.CanvasTexture:textures.createCanvas(this.shadowTexture,map.width,map.height)!;
  if(texture.width!==map.width||texture.height!==map.height)texture.setSize(map.width,map.height);
  texture.context.putImageData(new ImageData(map.data,map.width,map.height),0,0);texture.refresh();texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  this.shadows??=this.scene.add.image(0,0,this.shadowTexture).setOrigin(0).setDepth(LAYER.shadow).setBlendMode(Phaser.BlendModes.MULTIPLY);
  this.shadows.setFrame('__BASE').setPosition(x,y).setDisplaySize(map.width*cell,map.height*cell);
 }
 private removeShadows(){this.shadows?.destroy();this.shadows=undefined;this.shadowKey='';if(this.scene.textures.exists(this.shadowTexture))this.scene.textures.remove(this.shadowTexture);}
 private weather?:Phaser.GameObjects.Particles.ParticleEmitter;
 private filter?:Phaser.Filters.Controller;
 private storm?:{min:number,max:number,wait:number,thunderIn?:number};
 private thunderSound?:HTMLAudioElement;
 private boltGfx?:Phaser.GameObjects.Graphics;
 private boltAt:{fraction:number;age:number}|undefined;
 private removeStorm(){this.storm=undefined;this.thunderSound?.pause();this.thunderSound=undefined;this.boltAt=undefined;this.boltGfx?.clear();}
 /** Driven by the scene clock, so it stops while the game is paused. Light first, sound after. */
 private stormTick(delta:number){
  // The drawn bolt of the last clap, flickering out over half a second.
  if(this.boltAt){
   this.boltAt.age+=delta;const age=this.boltAt.age,life=520;
   if(!this.boltGfx){
    this.boltGfx=this.scene.add.graphics().setDepth(LAYER.weather+1).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD);
    /* Phaser's glow over the bolt, like the sky scene: the layered ribbon
       dissolves at the edges and the filter melts the rest of the border. */
    if(this.scene.game.renderer.type===Phaser.WEBGL){
     try{this.boltGfx.enableFilters();const glow=this.boltGfx.filters?.internal.addGlow(0xbcd4ff,1.6,0,1,false,10,18);glow?.setPaddingOverride(null);}
     catch{/* no glow filter on this build: the transparent layers carry it */}
    }
   }
   const g=this.boltGfx;g.clear();
   if(age>=life)this.boltAt=undefined;
   else{
    const cam=this.scene.cameras.main,unit=cam.height/13.5,groundY=cam.height*.8;
    const flicker=Math.floor(age/70),fade=age<300?1:1-(age-300)/(life-300);
    if(age<400&&flicker%3!==2){
     const points=boltPoints(this.boltAt.fraction*cam.width,groundY,unit,flicker);
     const ribbon=(path:readonly (readonly [number,number])[],scale:number)=>{
      for(const layer of BOLT_LAYERS){
       g.fillStyle(parseInt(layer.color.slice(1),16),layer.alpha*fade);
       g.beginPath();boltRibbon(path,unit*layer.width*scale).forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillPath();
      }};
     ribbon(points,1);
     for(const i of [3,5,7])ribbon(boltFork(points,i,unit,flicker),.45);
    }
   }
  }
  const s=this.storm;if(!s)return;
  if(s.thunderIn!==undefined&&(s.thunderIn-=delta)<=0){s.thunderIn=undefined;this.thunder();}
  if((s.wait-=delta)>0)return;
  s.wait=(s.min+Math.random()*Math.max(0,s.max-s.min))*1000;
  // Same plan as every clap: two flash pulses first, thunder 650–1300ms after.
  const prefs=playerPrefs(),plan=lightningPlan(Math.random,{reduced:!prefs.motion||prefs.weather==='reduced'});
  s.thunderIn=plan.thunderDelayMs;
  if(plan.visible)this.boltAt={fraction:plan.boltX,age:0};
  if(plan.pulses.length){const cam=this.scene.cameras.main;cam.flash(110,238,244,255);this.scene.time.delayedCall(150,()=>{if(playerPrefs().motion)cam.flash(300,238,244,255);});}
 }
 private thunder(){
  if(!this.wiring.audio)return;
  const sound=new Audio('audio/trovao.ogg'),mix=this.mixer.preferences;
  // Each thunder differs a little in pitch and volume.
  sound.playbackRate=.88+Math.random()*.24;sound.preservesPitch=false;
  sound.volume=(.65+Math.random()*.35)*mix.master*mix.sfx;
  this.thunderSound=sound;sound.play().catch(()=>{});
 }
 constructor(private scene:Phaser.Scene,private options:EffectsOptions={}){
  this.wiring={...wiringAll,...options.wiring};
  this.visuals=new Visuals(scene,{particles:this.wiring.particles,cameraFx:this.wiring.camera});this.mixer=gameMixer(scene);this.clock=gameDayClock(scene.game);
  scene.events.on(Phaser.Scenes.Events.UPDATE,this.tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{scene.events.off(Phaser.Scenes.Events.UPDATE,this.tick);this.release();this.mixer.releaseOwner(scene);});
 }
 private webgl(){if(this.scene.game.renderer.type!==Phaser.WEBGL)throw Error('Este efeito requer WebGL.');}
 /** Phaser 4.3 implements Lighting on Shapes; its generated d.ts omits the mixin. */
 lightable<T extends Phaser.GameObjects.GameObject>(object:T):T{
  if(!this.wiring.lighting)return object;
  if(this.scene.game.renderer.type===Phaser.WEBGL){const target=object as T&{setLighting?:(value:boolean)=>unknown};if(!target.setLighting)throw Error('Objeto não aceita iluminação.');this.litObjects.add(object);if(this.lightingActive)target.setLighting(true);object.once(Phaser.GameObjects.Events.DESTROY,()=>this.litObjects.delete(object));}
  return object;
 }
 private enableLighting(){if(!this.wiring.lighting)return;this.webgl();if(!this.lightingActive){this.lightingActive=true;for(const o of this.litObjects)(o as Phaser.GameObjects.GameObject&{setLighting:(v:boolean)=>unknown}).setLighting(true);}}
  async ambient(color:string){if(!this.wiring.lighting)return;this.clock.clear();this.lastAmbient='';this.ambientColor=color;this.enableLighting();await this.visuals.ambient(color);}
 /** Shows the hour owned by the game clock; the game advances it, not the renderer. */
 showHour(hour:number){if(!this.wiring.lighting)return;this.clock.set(false,hour,1000);}
 clearClock(){this.clock.clear();this.lastAmbient='';}
 setPlayerVolume(bus:'master'|'music'|'ambience'|'sfx'|'voice',volume:number){this.mixer.setPreference(bus,volume);}
 get playerVolume(){return this.mixer.preferences;}
 private resetLighting(){if(!this.lightingActive)return;this.lightingActive=false;for(const o of this.litObjects)(o as Phaser.GameObjects.GameObject&{setLighting:(v:boolean)=>unknown}).setLighting(false);}
 get stats(){return {sounds:this.mixer.count,lights:this.lights.size,weatherParticles:this.weather?.getAliveParticleCount()??0,filters:Number(!!this.filter),hour:this.clock.hour,shadowCells:this.shadowOpacity?this.options.occluders?.count??0:0};}
 private removeLight(id:string){this.bindings.delete(id);const light=this.lights.get(id);if(light){this.scene.lights.removeLight(light);this.lights.delete(id);this.lightColors.delete(id);}}
 private removeFilter(){if(this.filter){this.scene.cameras.main?.filters?.external?.remove(this.filter);this.filter=undefined;}this.disposeMask?.();this.disposeMask=undefined;}
 private removeMaterials(){for(const remove of this.materials.values())remove();this.materials.clear();}
 private removeWeather(){this.weather?.destroy();this.weather=undefined;}
 private release(){for(const id of this.lights.keys())this.removeLight(id);this.lastAmbient='';this.shadowOpacity=0;this.removeShadows();this.removeStorm();this.removeWeather();this.removeFilter();this.removeMaterials();}
 private cameraFilter(list:Phaser.GameObjects.Components.FilterList,kind:Exclude<ShaderKind,'none'>,strength:number):Phaser.Filters.Controller{
  if(isCustomShader(kind))return list.add(customFilter(this.scene,this.scene.cameras.main,kind,strength));
  switch(kind){
   case 'vignette':return list.addVignette(.5,.5,.75,strength);
   case 'grayscale':{const f=list.addColorMatrix();f.colorMatrix.grayscale(strength);return f;}
   case 'sepia':{const f=list.addColorMatrix();f.colorMatrix.sepia();f.colorMatrix.alpha=strength;return f;}
   case 'pixelate':return list.addPixelate(strength*8);
   case 'blur':return list.addBlur(0,2,2,strength*2);
   case 'bloom':{const pf=list.addParallelFilters();pf.top.addThreshold(.55,1);pf.top.addBlur(0,2,2,1.2);pf.blend.blendMode=Phaser.BlendModes.ADD;pf.blend.amount=strength;return pf;}
   case 'barrel':return list.addBarrel(1+strength*.22);
   case 'bokeh':return list.addBokeh(.5,strength,.2);
  }
 }
 async apply(raw:EffectStep,signal?:AbortSignal){
  signal?.throwIfAborted();const e=parseEffect(raw);
  switch(e.action){
   case 'audio.play':if(!this.wiring.audio)break;this.mixer.play(this.scene,e);break;
   case 'audio.stop':if(!this.wiring.audio)break;this.mixer.stop(e.soundId);break;
   case 'audio.mix':if(!this.wiring.audio)break;this.mixer.setMix(e.bus,e.volume);break;
   case 'audio.crossfade':if(!this.wiring.audio)break;await this.mixer.crossfade(this.scene,e,signal);break;
   case 'scene.transition':await transitionScene(this.scene,e.sceneId,e.durationMs,e.style,signal);break;
   case 'daynight.set':{
    if(!this.wiring.lighting)break;
    this.enableLighting();
    let hour=e.startHour;
    if(e.sync&&this.options.syncClock){hour=this.options.syncClock(e.enabled,e.startHour,e.dayLengthMs);this.clock.set(false,hour,e.dayLengthMs);}
    else this.clock.set(e.enabled,e.startHour,e.dayLengthMs);
    this.ambientColor=this.lastAmbient=daylight(hour);await this.visuals.ambient(this.lastAmbient);break;
   }
   case 'lighting.follow':{
    if(!this.wiring.lighting)break;
    const p=this.options.entityPosition?.(e.entityId);if(!p)throw Error('Entidade não encontrada: '+e.entityId);
    await this.apply({action:'lighting.point',lightId:e.lightId,x:p.x+e.offsetX,y:p.y+e.offsetY,radius:e.radius,color:e.color,intensity:e.intensity},signal);
    this.bindings.set(e.lightId,{entityId:e.entityId,offsetX:e.offsetX,offsetY:e.offsetY});break;
   }
   case 'lighting.shadows':{
    if(!this.wiring.lighting)break;
    this.webgl();if(e.enabled&&!this.options.occluders)throw Error('Cena sem camada de oclusores configurada.');
    this.shadowOpacity=e.enabled?e.opacity:0;this.shadowKey='';
    if(!this.shadowOpacity)this.removeShadows();else this.drawShadows();
    break;
   }
   case 'lighting.point':{
    if(!this.wiring.lighting)break;
    this.webgl();this.bindings.delete(e.lightId);
    const existing=this.lights.get(e.lightId);
    if(existing){this.lightColors.set(e.lightId,e.color);existing.setVisible(true).setPosition(e.x,e.y).setRadius(e.radius).setColor(rgb(e.color)).setIntensity(e.intensity);break;}
    if(!this.lightingActive){this.enableLighting();this.ambientColor=this.clock.hour===undefined?'#ffffff':daylight(this.clock.hour);await this.visuals.ambient(this.ambientColor);}
    if(this.lights.size>=Math.min(effectLimits.lights,this.scene.lights.maxLights))throw Error('Limite de luzes atingido.');
    this.lights.set(e.lightId,this.visuals.pointLight(e.x,e.y,e.radius,e.color,e.intensity));this.lightColors.set(e.lightId,e.color);break;
   }
   case 'lighting.remove':if(this.wiring.lighting)this.removeLight(e.lightId);break;
   case 'weather.set':{
    if(!this.wiring.particles)break;
    this.removeWeather();if(e.weather==='none'||e.intensity===0){this.removeStorm();break;}
    const rain=e.weather==='rain',snow=e.weather==='snow';
    const key='freedom:weather:'+e.weather;
    if(!this.scene.textures.exists(key)){
      const g=this.scene.make.graphics({x:0,y:0});g.fillStyle(rain?0xb7d9ed:snow?0xffffff:0xe8cba1);
      if(rain)g.fillRect(0,0,2,12);else g.fillCircle(3,3,snow?3:2);
      g.generateTexture(key,rain?2:6,rain?12:6);g.destroy();
    }
    // Screen-fixed particles are still zoomed around the centre: emit across the visible part only.
    const camera=this.scene.cameras.main,width=camera.width/camera.zoom,height=camera.height/camera.zoom,left=(camera.width-width)/2,top=(camera.height-height)/2;
    const speed=rain?370:snow?54:36;
    this.weather=this.scene.add.particles(0,0,key,{x:{min:left,max:left+width},y:top-12,
      speedX:{min:-30,max:10},speedY:{min:speed,max:speed*1.3},
      lifespan:Math.min(12000,(height+24)/speed*1000),frequency:Math.max(14,Math.round(100/e.intensity)),
      quantity:rain?4:2,alpha:{start:.75,end:.25},maxParticles:effectLimits.weatherParticles,maxAliveParticles:effectLimits.weatherParticles});
    this.weather.setDepth(LAYER.weather).setScrollFactor(0);break;
   }
   case 'weather.lightning':if(!this.wiring.particles)break;this.removeStorm();this.storm={min:e.minSeconds,max:e.maxSeconds,wait:1200};break;
   case 'filter.set':{
    if(!this.wiring.filters)break;
    if(e.filter==='none'||e.strength===0){this.removeFilter();break;}
    this.webgl();this.removeFilter();const camera=this.scene.cameras.main,list=camera.filters.external,kind=e.filter;
    if(!e.mask){this.filter=this.cameraFilter(list,kind,e.strength);break;}
    const masked=maskedFilter(this.scene,list,e.mask,into=>{this.cameraFilter(into,kind,e.strength);});
    this.filter=masked.filter;this.disposeMask=masked.dispose;break;
   }
   case 'material.set':{
    if(!this.wiring.filters)break;
    this.materials.get(e.targetId)?.();this.materials.delete(e.targetId);
    if(e.material==='none'||e.strength===0)break;
    this.webgl();const objects=this.options.targets?.(e.targetId)??[];
    if(!objects.length)throw Error('Objeto não encontrado nesta cena: '+e.targetId);
    const kind=e.material,removers=objects.map(o=>applyMaterial(this.scene,o,kind,e.strength,e.mask));
    this.materials.set(e.targetId,()=>removers.forEach(r=>r()));break;
   }
   case 'fx.clear':this.release();this.clock.clear();this.mixer.clear();this.visuals.resetTransient();if(this.lightingActive){await this.visuals.ambient('#ffffff');this.resetLighting();}break;
  }
 }
}
