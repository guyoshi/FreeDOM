import Phaser from 'phaser';
import {audioManifestSchema,defaultMix,effectLimits,mixedVolume,parseEffect} from '../core/effects.ts';
import type {AudioBus,EffectStep} from '../core/effects.ts';
import {Visuals} from './visuals.ts';
/** Call once in preload; the JSON is portable and sources belong to the game. */
export function preloadCues(scene:Phaser.Scene,manifest:unknown){
 const {cues}=audioManifestSchema.parse(manifest);
 for(const cue of cues)if(!scene.cache.audio.exists(cue.id))scene.load.audio(cue.id,cue.sources);
}
type Sound=Phaser.Sound.WebAudioSound|Phaser.Sound.HTML5AudioSound;
type Slot={sound:Sound,bus:AudioBus,volume:number};
const rgb=(hex:string)=>Phaser.Display.Color.HexStringToColor(hex).color;
/** Owns only the resources it creates; scene shutdown releases them. No global removeAll. */
export class Effects {
 readonly visuals:Visuals;
 private litObjects=new Set<Phaser.GameObjects.GameObject>();
 private lightingActive=false;
 private lights=new Map<string,Phaser.GameObjects.Light>();
 private sounds=new Map<string,Slot>();
 private weather?:Phaser.GameObjects.Particles.ParticleEmitter;
 private filter?:Phaser.Filters.Controller;
 private mix=defaultMix();
 constructor(private scene:Phaser.Scene){
  this.visuals=new Visuals(scene);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.release());
 }
 private webgl(){if(this.scene.game.renderer.type!==Phaser.WEBGL)throw Error('Este efeito requer WebGL.');}
 /** Phaser 4.3 implements Lighting on Shapes; its generated d.ts omits the mixin. */
 lightable<T extends Phaser.GameObjects.GameObject>(object:T):T{
  if(this.scene.game.renderer.type===Phaser.WEBGL){const target=object as T&{setLighting?:(value:boolean)=>unknown};if(!target.setLighting)throw Error('Objeto não aceita iluminação.');this.litObjects.add(object);if(this.lightingActive)target.setLighting(true);object.once(Phaser.GameObjects.Events.DESTROY,()=>this.litObjects.delete(object));}
  return object;
 }
 private enableLighting(){this.webgl();if(!this.lightingActive){this.lightingActive=true;for(const o of this.litObjects)(o as Phaser.GameObjects.GameObject&{setLighting:(v:boolean)=>unknown}).setLighting(true);}}
 async ambient(color:string){this.enableLighting();await this.visuals.ambient(color);}
 private resetLighting(){if(!this.lightingActive)return;this.lightingActive=false;for(const o of this.litObjects)(o as Phaser.GameObjects.GameObject&{setLighting:(v:boolean)=>unknown}).setLighting(false);}
 get stats(){return {sounds:this.sounds.size,lights:this.lights.size,weatherParticles:this.weather?.getAliveParticleCount()??0,filters:Number(!!this.filter)};}
 private stop(id:string){
  const slot=this.sounds.get(id);if(!slot)return;
  this.sounds.delete(id);slot.sound.destroy();
 }
 private removeLight(id:string){const light=this.lights.get(id);if(light){this.scene.lights.removeLight(light);this.lights.delete(id);}}
 private removeFilter(){if(this.filter){this.scene.cameras.main.filters.external.remove(this.filter);this.filter=undefined;}}
 private removeWeather(){this.weather?.destroy();this.weather=undefined;}
 private release(){for(const id of this.sounds.keys())this.stop(id);for(const id of this.lights.keys())this.removeLight(id);this.removeWeather();this.removeFilter();}
 async apply(raw:EffectStep,signal?:AbortSignal){
  signal?.throwIfAborted();const e=parseEffect(raw);
  switch(e.action){
   case 'audio.play':{
    if(!this.scene.cache.audio.exists(e.cueId))throw Error('Áudio não carregado: '+e.cueId);
    if(!this.sounds.has(e.soundId)&&this.sounds.size>=effectLimits.sounds)throw Error('Limite de sons atingido.');
    this.stop(e.soundId);
    const sound=this.scene.sound.add(e.cueId,{volume:mixedVolume(this.mix,e.bus,e.volume),loop:e.loop}) as Sound;
    this.sounds.set(e.soundId,{sound,bus:e.bus,volume:e.volume});
    sound.once(Phaser.Sound.Events.COMPLETE,()=>{if(this.sounds.get(e.soundId)?.sound===sound)this.stop(e.soundId);});
    if(!sound.play()){this.stop(e.soundId);throw Error('Não foi possível iniciar o áudio. Interaja com o jogo e verifique o arquivo.');}
    break;
   }
   case 'audio.stop':this.stop(e.soundId);break;
   case 'audio.mix':this.mix[e.bus]=e.volume;for(const slot of this.sounds.values())slot.sound.setVolume(mixedVolume(this.mix,slot.bus,slot.volume));break;
   case 'lighting.point':{
    this.webgl();
    const existing=this.lights.get(e.lightId);
    if(existing){existing.setPosition(e.x,e.y).setRadius(e.radius).setColor(rgb(e.color)).setIntensity(e.intensity);break;}
    // maxLights is -1 until the light manager is enabled, so enable before checking the limit.
    if(!this.lightingActive)await this.ambient('#ffffff');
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
    switch(e.filter){
      case 'vignette':this.filter=list.addVignette(.5,.5,.75,e.strength);break;
      case 'grayscale':{const f=list.addColorMatrix();f.colorMatrix.grayscale(e.strength);this.filter=f;break;}
      case 'sepia':{const f=list.addColorMatrix();f.colorMatrix.sepia();f.colorMatrix.alpha=e.strength;this.filter=f;break;}
      case 'pixelate':this.filter=list.addPixelate(e.strength*8);break;
      case 'blur':this.filter=list.addBlur(0,2,2,e.strength*2);break;
    }break;
   }
   case 'fx.clear':this.release();this.mix=defaultMix();this.visuals.resetTransient();if(this.lightingActive){await this.visuals.ambient('#ffffff');this.resetLighting();}break;
  }
 }
}
